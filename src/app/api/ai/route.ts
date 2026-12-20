import { NextResponse } from 'next/server';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { translate, EmptyResponseError } from '@/lib/translate';

// Secrets come from Cloudflare: `wrangler secret put` in production, .dev.vars locally
// (next dev and preview). process.env is a fallback for other hosts.
async function getOpenAIKey() {
    const { env } = await getCloudflareContext({ async: true });
    return (env as { OPENAI_API_KEY?: string }).OPENAI_API_KEY || process.env.OPENAI_API_KEY;
}

// Bound the actual bytes read, including requests without Content-Length.
const MAX_BODY_BYTES = 16 * 1024;
const MAX_PROMPT_LENGTH = 4096;

function rejectInput(error: string, status: number) {
    return NextResponse.json({ error, source: 'ai' }, { status });
}

export async function POST(req: Request) {
    const mediaType = req.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
    if (mediaType !== 'application/json') {
        return rejectInput('Expected a JSON request', 415);
    }

    const reader = req.body?.getReader();
    if (!reader) return rejectInput('Prompt is required', 400);
    let prompt: unknown;
    try {
        const decoder = new TextDecoder('utf-8', { fatal: true });
        let size = 0;
        let text = '';
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            size += value.byteLength;
            if (size > MAX_BODY_BYTES) {
                void reader.cancel().catch(() => {});
                return rejectInput('Request too large', 413);
            }
            text += decoder.decode(value, { stream: true });
        }
        prompt = JSON.parse(text + decoder.decode())?.prompt;
    } catch {
        return rejectInput('Invalid JSON request', 400);
    } finally {
        reader.releaseLock();
    }
    if (typeof prompt !== 'string' || !prompt.trim()) return rejectInput('Prompt is required', 400);
    if (prompt.length > MAX_PROMPT_LENGTH) return rejectInput('Prompt too long', 413);

    try {
        const apiKey = await getOpenAIKey();
        if (!apiKey) {
            console.error('OPENAI_API_KEY is not set');
            return NextResponse.json({ error: 'AI search is not configured', source: 'ai' }, { status: 500 });
        }
        // query is '' when no card can match; noMatchReason then says why
        const { query, interpretation, assumptions, noMatchReason } = await translate(prompt, {
            apiKey,
            model: process.env.OPENAI_MODEL,
        });
        return NextResponse.json({ query, interpretation, assumptions, noMatchReason });
    } catch (err) {
        if (err instanceof EmptyResponseError) {
            return NextResponse.json({ error: err.message, source: 'ai' }, { status: 500 });
        }
        // Provider messages can contain request data or fragments of credentials.
        console.error('AI search failed');
        return NextResponse.json({ error: 'Failed to process query', source: 'ai' }, { status: 500 });
    }
}
