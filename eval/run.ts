// Search eval: runs every phrase in cases.json through translate() and Scryfall,
// then scores the cards that come back. See eval/README.md.
//
//   npm run eval                      run all cases
//   npm run eval -- --only a,b        run some cases by id
//   npm run eval -- --model <name>    try another model
//   npm run eval -- --save-baseline   also write eval/baseline.json
//   npm run eval -- --check-cases     verify the card names in cases.json (no AI calls)
//   npm run eval -- --no-cache        ignore cached Scryfall responses

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { translate, DEFAULT_MODEL } from '../src/lib/translate.ts';
import type { TranslateResult } from '../src/lib/translate.ts';

// ---------- types ----------

interface Constraints {
    colorIdentityWithin?: string; // every card's color identity fits inside these colors
    colorsInclude?: string; // every card has all of these colors
    colorsExactly?: string; // every card has exactly these colors
    mvLt?: number;
    mvLte?: number;
    mvEq?: number;
    powerGte?: number;
    typeIncludes?: string[]; // words that must be in the type line
    typeExcludes?: string[];
    keywordsAll?: string[]; // keyword abilities the card itself has
    legal?: string; // format name, e.g. "commander"
    banned?: string;
    layoutIn?: string[]; // Scryfall layouts, e.g. "transform", "modal_dfc"
    nameIncludes?: string;
    maxResults?: number; // applies to the whole result, not to each card
}

interface EvalCase {
    id: string;
    category: string;
    prompt: string;
    notes?: string;
    expect: {
        empty?: boolean;
        constraints?: Constraints;
        mustInclude?: string[];
        mustExclude?: string[];
    };
}

interface Card {
    name: string;
    cmc?: number;
    colors?: string[];
    color_identity?: string[];
    type_line?: string;
    keywords?: string[];
    power?: string;
    layout?: string;
    legalities?: Record<string, string>;
    card_faces?: { colors?: string[]; power?: string }[];
}

interface Check {
    pass: boolean;
    score: number; // 0 to 1
    detail: string;
}

interface CaseResult {
    id: string;
    category: string;
    prompt: string;
    query: string | null;
    effectiveQuery: string | null;
    interpretation: string | null;
    assumptions: string[];
    noMatchReason: string | null;
    latencyMs: number | null;
    usage: TranslateResult['usage'];
    totalCards: number | null;
    checks: Record<string, Check>;
    pass: boolean;
    score: number;
}

// ---------- setup ----------

const EVAL_DIR = import.meta.dirname;
const ROOT = path.join(EVAL_DIR, '..');
const CACHE_DIR = path.join(EVAL_DIR, '.cache');
const RESULTS_DIR = path.join(EVAL_DIR, 'results');
const BASELINE_FILE = path.join(EVAL_DIR, 'baseline.json');

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(name);
const option = (name: string) => {
    const i = args.indexOf(name);
    return i >= 0 ? args[i + 1] : undefined;
};

const cases: EvalCase[] = JSON.parse(readFileSync(path.join(EVAL_DIR, 'cases.json'), 'utf8'));

// ---------- Scryfall client: cached on disk, at most ~1.6 requests per second ----------

const SCRYFALL = 'https://api.scryfall.com';
const SCRYFALL_HEADERS = { 'User-Agent': 'deepScry-eval/0.1', Accept: 'application/json' };
const MIN_GAP_MS = 600; // Scryfall allows 2 searches per second
const useCache = !flag('--no-cache');
let lastRequestAt = 0;
let networkRequests = 0;

interface ScryfallResponse {
    status: number;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    body: any;
}

async function scryfall(urlPath: string, jsonBody?: unknown): Promise<ScryfallResponse> {
    const key = createHash('sha1').update(urlPath + (jsonBody ? JSON.stringify(jsonBody) : '')).digest('hex');
    const file = path.join(CACHE_DIR, `${key}.json`);
    if (useCache && existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));

    const wait = lastRequestAt + MIN_GAP_MS - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    lastRequestAt = Date.now();
    networkRequests++;

    const res = await fetch(SCRYFALL + urlPath, {
        method: jsonBody ? 'POST' : 'GET',
        headers: jsonBody ? { ...SCRYFALL_HEADERS, 'Content-Type': 'application/json' } : SCRYFALL_HEADERS,
        body: jsonBody ? JSON.stringify(jsonBody) : undefined,
    });

    // A 429 locks us out for 30 seconds and repeat offences risk a ban: stop the whole run.
    if (res.status === 429) throw new Error('Scryfall rate limit hit (HTTP 429). Wait a minute and run again.');

    const result = { status: res.status, body: await res.json().catch(() => null) };
    if (res.status < 500) {
        mkdirSync(CACHE_DIR, { recursive: true });
        writeFileSync(file, JSON.stringify(result));
    }
    return result;
}

interface SearchResult {
    error: string | null;
    cards: Card[]; // first page, up to 175
    total: number;
    hasMore: boolean;
}

async function search(query: string): Promise<SearchResult> {
    const { status, body } = await scryfall(`/cards/search?unique=cards&q=${encodeURIComponent(query)}`);
    if (status === 200) {
        return { error: null, cards: body.data, total: body.total_cards, hasMore: !!body.has_more };
    }
    // A valid query that matches nothing is a 404 not_found, same as the app treats it
    if (status === 404 && body?.code === 'not_found') return { error: null, cards: [], total: 0, hasMore: false };
    return { error: body?.details || `Scryfall returned HTTP ${status}`, cards: [], total: 0, hasMore: false };
}

// Same rules as /api/cards: wrap plain queries in parentheses, and fall back from
// an exact name (!"Name") that finds nothing to a plain search on the name.
const EXACT_NAME = /^!\s*"(.+)"$/;

async function searchLikeTheApp(query: string) {
    const exact = query.match(EXACT_NAME);
    let effective = exact ? query : `(${query})`;
    let result = await search(effective);
    if (exact && (result.error || result.cards.length === 0)) {
        effective = exact[1];
        result = await search(effective);
    }
    return { effective, result };
}

// ---------- card checks ----------

const sorted = (letters: string[]) => [...letters].sort().join('');
const cardColors = (c: Card) => c.colors ?? [...new Set((c.card_faces ?? []).flatMap((f) => f.colors ?? []))];
// Highest power of any face: Scryfall's pow>= matches a card when either face qualifies
const cardPower = (c: Card) =>
    Math.max(...[c.power, ...(c.card_faces ?? []).map((f) => f.power)].map(Number).filter((n) => !Number.isNaN(n)), -Infinity);
const hasName = (c: Card, name: string) =>
    [c.name, ...c.name.split(' // ')].some((n) => n.toLowerCase() === name.toLowerCase());

// Returns the constraints this card breaks (empty array = card is fine)
function brokenConstraints(c: Card, k: Constraints): string[] {
    const broken: string[] = [];
    const colors = cardColors(c);
    const type = (c.type_line ?? '').toLowerCase();
    const mv = c.cmc ?? 0;
    // isOk is only called when the case sets that constraint
    const check = (name: keyof Constraints, isOk: () => boolean) => {
        if (k[name] !== undefined && !isOk()) broken.push(name);
    };

    check('colorIdentityWithin', () => (c.color_identity ?? []).every((x) => k.colorIdentityWithin!.includes(x)));
    check('colorsInclude', () => [...(k.colorsInclude ?? '')].every((x) => colors.includes(x)));
    check('colorsExactly', () => sorted(colors) === sorted([...(k.colorsExactly ?? '')]));
    check('mvLt', () => mv < k.mvLt!);
    check('mvLte', () => mv <= k.mvLte!);
    check('mvEq', () => mv === k.mvEq);
    check('powerGte', () => cardPower(c) >= k.powerGte!);
    check('typeIncludes', () => (k.typeIncludes ?? []).every((t) => type.includes(t.toLowerCase())));
    check('typeExcludes', () => !(k.typeExcludes ?? []).some((t) => type.includes(t.toLowerCase())));
    check('keywordsAll', () => (k.keywordsAll ?? []).every((w) => (c.keywords ?? []).includes(w)));
    check('legal', () => ['legal', 'restricted'].includes(c.legalities?.[k.legal!] ?? ''));
    check('banned', () => c.legalities?.[k.banned!] === 'banned');
    check('layoutIn', () => (k.layoutIn ?? []).includes(c.layout ?? ''));
    check('nameIncludes', () => c.name.toLowerCase().includes((k.nameIncludes ?? '').toLowerCase()));
    return broken;
}

// ---------- scoring one case ----------

const fail = (detail: string): Check => ({ pass: false, score: 0, detail });
const ok = (detail = ''): Check => ({ pass: true, score: 1, detail });

async function scoreCase(c: EvalCase, t: TranslateResult | Error): Promise<CaseResult> {
    const base = { id: c.id, category: c.category, prompt: c.prompt };
    const finish = (partial: Omit<CaseResult, 'id' | 'category' | 'prompt' | 'pass' | 'score'>): CaseResult => {
        const list = Object.values(partial.checks);
        return {
            ...base,
            ...partial,
            pass: list.every((x) => x.pass),
            score: list.reduce((sum, x) => sum + x.score, 0) / list.length,
        };
    };
    const empty = {
        query: null, effectiveQuery: null, interpretation: null, assumptions: [], noMatchReason: null,
        latencyMs: null, usage: null, totalCards: null,
    };

    if (t instanceof Error) return finish({ ...empty, checks: { valid: fail(`translation failed: ${t.message}`) } });

    const info = {
        query: t.query, interpretation: t.interpretation, assumptions: t.assumptions, noMatchReason: t.noMatchReason,
        latencyMs: t.latencyMs, usage: t.usage,
    };
    // No query means the model says nothing can match. Right for "empty" cases, wrong for the rest.
    if (!t.query) {
        const reason = `no query: ${t.noMatchReason}`;
        const checks = c.expect.empty
            ? { valid: ok(), results: ok(reason) }
            : { valid: ok(), results: fail(reason) };
        return finish({ ...empty, ...info, totalCards: 0, checks });
    }

    const { effective, result } = await searchLikeTheApp(t.query);
    if (result.error) {
        return finish({ ...empty, ...info, effectiveQuery: effective, checks: { valid: fail(`Scryfall rejected the query: ${result.error}`) } });
    }

    const checks: Record<string, Check> = { valid: ok() };
    const { constraints, mustInclude = [], mustExclude = [] } = c.expect;

    if (c.expect.empty) {
        checks.results = result.total === 0 ? ok('no cards, as expected') : fail(`expected no cards, got ${result.total}`);
    } else if (result.total === 0) {
        checks.results = fail('no cards returned');
    } else {
        checks.results = ok(`${result.total} cards`);
    }

    if (!c.expect.empty && constraints) {
        const { maxResults, ...perCard } = constraints;
        const problems: string[] = [];
        let score = result.total === 0 ? 0 : 1;

        if (result.total === 0) problems.push('no cards to check');
        if (maxResults !== undefined && result.total > maxResults) {
            problems.push(`${result.total} cards, expected at most ${maxResults}`);
            score = 0;
        }
        if (Object.keys(perCard).length > 0 && result.cards.length > 0) {
            const bad = result.cards
                .map((card) => ({ card, broken: brokenConstraints(card, perCard) }))
                .filter((x) => x.broken.length > 0);
            if (bad.length > 0) {
                const sample = bad.slice(0, 3).map((x) => `${x.card.name} (${x.broken.join(', ')})`).join('; ');
                problems.push(`${bad.length} of ${result.cards.length} cards on page 1 break constraints, e.g. ${sample}`);
                score = Math.min(score, 1 - bad.length / result.cards.length);
            }
        }
        checks.constraints = { pass: problems.length === 0, score, detail: problems.join(' | ') };
    }

    // Which of the named cards are in the full result? If everything fit on page 1 we
    // already know; otherwise ask Scryfall with one combined query.
    const names = [...mustInclude, ...mustExclude];
    if (!c.expect.empty && names.length > 0) {
        let found = result.cards;
        if (result.hasMore) {
            const nameFilter = names.map((n) => `!"${n}"`).join(' or ');
            found = (await search(`(${effective}) (${nameFilter})`)).cards;
        }
        const present = (name: string) => found.some((card) => hasName(card, name));

        if (mustInclude.length > 0) {
            const missing = mustInclude.filter((n) => !present(n));
            checks.mustInclude = {
                pass: missing.length === 0,
                score: 1 - missing.length / mustInclude.length,
                detail: missing.length ? `missing: ${missing.join(', ')}` : '',
            };
        }
        if (mustExclude.length > 0) {
            const unwanted = mustExclude.filter(present);
            checks.mustExclude = {
                pass: unwanted.length === 0,
                score: 1 - unwanted.length / mustExclude.length,
                detail: unwanted.length ? `should not appear: ${unwanted.join(', ')}` : '',
            };
        }
    }

    return finish({ ...info, effectiveQuery: effective, totalCards: result.total, checks });
}

// ---------- --check-cases: are the card names real, and do they fit their own case? ----------

async function checkCases() {
    const names = [...new Set(cases.flatMap((c) => [...(c.expect.mustInclude ?? []), ...(c.expect.mustExclude ?? [])]))];
    const cards: Card[] = [];
    const notFound: string[] = [];

    for (let i = 0; i < names.length; i += 75) {
        const identifiers = names.slice(i, i + 75).map((name) => ({ name }));
        const { status, body } = await scryfall('/cards/collection', { identifiers });
        if (status !== 200) throw new Error(`Scryfall /cards/collection returned HTTP ${status}`);
        cards.push(...body.data);
        notFound.push(...body.not_found.map((x: { name: string }) => x.name));
    }

    let problems = notFound.length;
    for (const name of notFound) console.log(`NOT A CARD   "${name}"`);

    for (const c of cases) {
        const perCard = { ...c.expect.constraints };
        delete perCard.maxResults; // applies to a whole result, not to one card
        for (const name of c.expect.mustInclude ?? []) {
            const card = cards.find((x) => hasName(x, name));
            const broken = card ? brokenConstraints(card, perCard) : [];
            if (broken.length > 0) {
                problems++;
                console.log(`BAD EXAMPLE  ${c.id}: "${name}" breaks this case's own constraints (${broken.join(', ')})`);
            }
        }
    }

    console.log(`\nChecked ${names.length} card names across ${cases.length} cases: ${problems} problem(s).`);
    process.exitCode = problems > 0 ? 1 : 0;
}

// ---------- main run ----------

function readOpenAIKey() {
    if (process.env.OPENAI_API_KEY) return process.env.OPENAI_API_KEY;
    const file = path.join(ROOT, '.dev.vars');
    const match = existsSync(file) && readFileSync(file, 'utf8').match(/^OPENAI_API_KEY\s*=\s*(.+)$/m);
    if (!match) throw new Error('OPENAI_API_KEY not found. Put it in .dev.vars (see README).');
    return match[1].trim().replace(/^["']|["']$/g, '');
}

// Run fn over items, a few at a time, keeping the order
async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
    const out: R[] = new Array(items.length);
    let next = 0;
    const worker = async () => {
        while (next < items.length) {
            const i = next++;
            out[i] = await fn(items[i]);
        }
    };
    await Promise.all(Array.from({ length: limit }, worker));
    return out;
}

const percentile = (values: number[], p: number) => {
    const s = [...values].sort((a, b) => a - b);
    return s.length ? s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))] : 0;
};
const pct = (n: number) => `${Math.round(n * 100)}%`;

async function run() {
    const apiKey = readOpenAIKey();
    const model = option('--model') || process.env.OPENAI_MODEL || DEFAULT_MODEL;
    const only = option('--only')?.split(',');
    const selected = only ? cases.filter((c) => only.includes(c.id)) : cases;
    if (selected.length === 0) throw new Error('No cases match --only');

    console.log(`Translating ${selected.length} phrases with ${model}...`);
    const translations = await mapLimit(selected, 4, (c) =>
        translate(c.prompt, { apiKey, model }).catch((err) => (err instanceof Error ? err : new Error(String(err))))
    );

    console.log('Searching Scryfall and scoring...\n');
    const results: CaseResult[] = [];
    for (let i = 0; i < selected.length; i++) {
        const r = await scoreCase(selected[i], translations[i]);
        results.push(r);
        console.log(`${r.pass ? 'PASS' : 'FAIL'} ${pct(r.score).padStart(4)}  ${r.id.padEnd(26)} ${r.query ?? '(no query)'}`);
        for (const [name, check] of Object.entries(r.checks)) {
            if (!check.pass) console.log(`             - ${name}: ${check.detail}`);
        }
    }

    const passed = results.filter((r) => r.pass).length;
    const meanScore = results.reduce((s, r) => s + r.score, 0) / results.length;
    const latencies = results.flatMap((r) => (r.latencyMs == null ? [] : [r.latencyMs]));
    const byCategory: Record<string, { passed: number; total: number; score: number }> = {};
    for (const r of results) {
        const cat = (byCategory[r.category] ??= { passed: 0, total: 0, score: 0 });
        cat.total++;
        cat.score += r.score;
        if (r.pass) cat.passed++;
    }
    for (const cat of Object.values(byCategory)) cat.score /= cat.total;

    const summary = {
        model,
        date: new Date().toISOString(),
        cases: results.length,
        passed,
        passRate: passed / results.length,
        meanScore,
        byCategory,
        latencyMs: { p50: percentile(latencies, 50), p95: percentile(latencies, 95) },
        tokens: {
            input: results.reduce((s, r) => s + (r.usage?.inputTokens ?? 0), 0),
            output: results.reduce((s, r) => s + (r.usage?.outputTokens ?? 0), 0),
        },
    };

    console.log('\nBy category');
    for (const [name, cat] of Object.entries(byCategory)) {
        console.log(`  ${name.padEnd(10)} ${cat.passed}/${cat.total} passed, score ${pct(cat.score)}`);
    }
    console.log(`\nOVERALL  ${passed}/${results.length} passed (${pct(summary.passRate)}), mean score ${pct(meanScore)}`);
    console.log(`AI       ${model}, latency p50 ${summary.latencyMs.p50} ms, p95 ${summary.latencyMs.p95} ms, tokens ${summary.tokens.input} in / ${summary.tokens.output} out`);
    console.log(`Scryfall ${networkRequests} network request(s), the rest came from eval/.cache`);

    if (existsSync(BASELINE_FILE)) {
        const baseline = JSON.parse(readFileSync(BASELINE_FILE, 'utf8'));
        const before = new Map<string, boolean>(baseline.results.map((r: CaseResult) => [r.id, r.pass]));
        const fixed = results.filter((r) => r.pass && before.get(r.id) === false).map((r) => r.id);
        const broke = results.filter((r) => !r.pass && before.get(r.id) === true).map((r) => r.id);
        console.log(`\nBASELINE ${baseline.summary.passed}/${baseline.summary.cases} passed, mean score ${pct(baseline.summary.meanScore)} (${baseline.summary.model})`);
        if (fixed.length) console.log(`  now passing: ${fixed.join(', ')}`);
        if (broke.length) console.log(`  now FAILING: ${broke.join(', ')}`);
    }

    const output = JSON.stringify({ summary, results }, null, 2) + '\n';
    mkdirSync(RESULTS_DIR, { recursive: true });
    const file = path.join(RESULTS_DIR, `${summary.date.replace(/[:.]/g, '-')}.json`);
    writeFileSync(file, output);
    console.log(`\nSaved ${path.relative(ROOT, file)}`);

    if (flag('--save-baseline')) {
        if (only) throw new Error('--save-baseline needs a full run, remove --only');
        writeFileSync(BASELINE_FILE, output);
        console.log(`Saved ${path.relative(ROOT, BASELINE_FILE)}`);
    }
}

(flag('--check-cases') ? checkCases() : run()).catch((err) => {
    console.error(`\nERROR: ${err instanceof Error ? err.message : err}`);
    process.exitCode = 1;
});
