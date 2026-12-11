import OpenAI from 'openai';

// The translation layer: natural language in, Scryfall query out.
// Used by the /api/ai route and by the eval script (eval/run.ts), so keep it
// free of Next.js and Cloudflare imports.

export const DEFAULT_MODEL = 'gpt-6.2-sol';

export interface StructuredSearch {
    name: string | null;
    colors: string[] | null;
    type: string | null;
    oracleText: string | null;
    cmc: number | null;
}

export interface TranslateOptions {
    apiKey: string;
    model?: string;
}

export interface TranslateResult {
    query: string;
    structured: StructuredSearch;
    model: string;
    latencyMs: number;
    usage: { inputTokens: number; outputTokens: number } | null;
}

export class EmptyResponseError extends Error {
    constructor() {
        super('Received empty response from OpenAI');
    }
}

export const SYSTEM_PROMPT = `You are a Magic: The Gathering search assistant. 
Convert user queries into structured search parameters.

- If the user is clearly asking for a **specific card** (e.g., "Delver of Secrets", "Questing Beast", "Black Lotus"), ONLY populate the 'name' field with the full card name and set every other field to null.
- If the user asks for something more descriptive (e.g., "4 mana green creature"), populate the other fields (colors, type, oracleText, cmc) and set 'name' to null. Use null for any field the user did not mention.
- Colors are single letters: w, u, b, r, g.
- For flip cards or double-faced cards, just provide the primary name.`;

// Strict structured output: every key is required, unused ones come back as null
export const RESPONSE_SCHEMA = {
    type: 'object',
    properties: {
        name: { type: ['string', 'null'] },
        colors: { type: ['array', 'null'], items: { type: 'string' } },
        type: { type: ['string', 'null'] },
        oracleText: { type: ['string', 'null'] },
        cmc: { type: ['number', 'null'] },
    },
    required: ['name', 'colors', 'type', 'oracleText', 'cmc'],
    additionalProperties: false,
};

// Builds the Scryfall query from the model's structured answer
export function buildScryfallQuery(data: StructuredSearch) {
    if (data.name) {
        return `!"${data.name}"`;
    }

    const parts: string[] = [];
    if (Array.isArray(data.colors) && data.colors.length > 0) {
        parts.push(`c:${data.colors.join('').toLowerCase()}`);
    }

    if (data.type) parts.push(`t:${data.type}`);
    if (data.oracleText) parts.push(`o:"${data.oracleText}"`);

    // != null so OpenAI's null (strict schema) is skipped, but cmc 0 is kept
    if (data.cmc != null) parts.push(`cmc=${data.cmc}`);

    return parts.join(' ');
}

export async function translate(prompt: string, options: TranslateOptions): Promise<TranslateResult> {
    const model = options.model || DEFAULT_MODEL;

    // Use the runtime's fetch: the SDK's default Node HTTP client fails on Cloudflare Workers
    const openai = new OpenAI({
        apiKey: options.apiKey,
        fetch: (input, init) => globalThis.fetch(input, init),
    });

    const started = Date.now();
    const completion = await openai.chat.completions.create({
        model,
        messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: prompt },
        ],
        response_format: {
            type: 'json_schema',
            json_schema: { name: 'scryfall_search', strict: true, schema: RESPONSE_SCHEMA },
        },
    });
    const latencyMs = Date.now() - started;

    const text = completion.choices[0]?.message?.content;
    if (!text) throw new EmptyResponseError();

    const structured = JSON.parse(text) as StructuredSearch;

    return {
        query: buildScryfallQuery(structured),
        structured,
        model,
        latencyMs,
        usage: completion.usage
            ? { inputTokens: completion.usage.prompt_tokens, outputTokens: completion.usage.completion_tokens }
            : null,
    };
}
