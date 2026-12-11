import { NextRequest, NextResponse } from 'next/server';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { translate, EmptyResponseError } from '@/lib/translate';

// Secrets come from Cloudflare: `wrangler secret put` in production, .dev.vars locally
// (next dev and preview). process.env is a fallback for other hosts.
async function getOpenAIKey() {
    const { env } = await getCloudflareContext({ async: true });
    return (env as { OPENAI_API_KEY?: string }).OPENAI_API_KEY || process.env.OPENAI_API_KEY;
}

export async function POST(req: NextRequest) {
    const { prompt } = await req.json();

    if (!prompt) {
        return NextResponse.json({ error: 'Prompt is required', source: 'ai' }, { status: 400 });
    }

    const apiKey = await getOpenAIKey();
    if (!apiKey) {
        console.error('OPENAI_API_KEY is not set');
        return NextResponse.json({ error: 'AI search is not configured', source: 'ai' }, { status: 500 });
    }

    try {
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
        console.error('OpenAI error:', err instanceof Error ? err.message : err);
        return NextResponse.json({ error: 'Failed to process query', source: 'ai' }, { status: 500 });
    }
}
