import { NextRequest, NextResponse } from 'next/server';
import OpenAI from 'openai';
import { getCloudflareContext } from '@opennextjs/cloudflare';

// Secrets come from Cloudflare: `wrangler secret put` in production, .dev.vars locally
// (next dev and preview). process.env is a fallback for other hosts.
async function getOpenAIKey() {
    const { env } = await getCloudflareContext({ async: true });
    return (env as { OPENAI_API_KEY?: string }).OPENAI_API_KEY || process.env.OPENAI_API_KEY;
}

// Helper to build Scryfall query from structured data
function buildScryfallQuery(data: any) {
    if (data.name) {
        return `!"${data.name}"`;
    }

    const parts = [];
    const colorVal = data.colors || data.color;
    if (colorVal && Array.isArray(colorVal) && colorVal.length > 0) {
        parts.push(`c:${colorVal.join('').toLowerCase()}`);
    }

    if (data.type) parts.push(`t:${data.type}`);

    const textVal = data.oracleText || data.text || data.oracle_text;
    if (textVal) parts.push(`o:"${textVal}"`);

    // != null so OpenAI's null (strict schema) is skipped, but cmc 0 is kept
    if (data.cmc != null) parts.push(`cmc=${data.cmc}`);

    return parts.join(' ');
}

const SYSTEM_PROMPT = `You are a Magic: The Gathering search assistant. 
Convert user queries into structured search parameters.

- If the user is clearly asking for a **specific card** (e.g., "Delver of Secrets", "Questing Beast", "Black Lotus"), ONLY populate the 'name' field with the full card name and set every other field to null.
- If the user asks for something more descriptive (e.g., "4 mana green creature"), populate the other fields (colors, type, oracleText, cmc) and set 'name' to null. Use null for any field the user did not mention.
- Colors are single letters: w, u, b, r, g.
- For flip cards or double-faced cards, just provide the primary name.`;

// Strict structured output: every key is required, unused ones come back as null
const RESPONSE_SCHEMA = {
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

    // Use the runtime's fetch: the SDK's default Node HTTP client fails on Cloudflare Workers
    const openai = new OpenAI({
        apiKey,
        fetch: (input, init) => globalThis.fetch(input, init),
    });

    try {
        const completion = await openai.chat.completions.create({
            model: process.env.OPENAI_MODEL || 'gpt-6.2-sol',
            messages: [
                { role: 'system', content: SYSTEM_PROMPT },
                { role: 'user', content: prompt },
            ],
            response_format: {
                type: 'json_schema',
                json_schema: { name: 'scryfall_search', strict: true, schema: RESPONSE_SCHEMA },
            },
        });

        const text = completion.choices[0]?.message?.content;

        if (!text) {
            return NextResponse.json({ error: 'Received empty response from OpenAI', source: 'ai' }, { status: 500 });
        }

        const jsonResponse = JSON.parse(text);
        const scryfallQuery = buildScryfallQuery(jsonResponse);

        return NextResponse.json({ query: scryfallQuery, structured: jsonResponse });
    } catch (err: any) {
        console.error('OpenAI error:', err.message);
        return NextResponse.json({ error: 'Failed to process query', source: 'ai' }, { status: 500 });
    }
}
