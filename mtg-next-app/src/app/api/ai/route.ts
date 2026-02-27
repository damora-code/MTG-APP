import { NextRequest, NextResponse } from 'next/server';
import { VertexAI, SchemaType } from '@google-cloud/vertexai';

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

    if (data.cmc !== undefined) parts.push(`cmc=${data.cmc}`);

    return parts.join(' ');
}

export async function POST(req: NextRequest) {
    const { prompt } = await req.json();

    if (!prompt) {
        return NextResponse.json({ error: 'Prompt is required' }, { status: 400 });
    }

    const project = process.env.GOOGLE_CLOUD_PROJECT || 'mtg-app-488016';
    const location = process.env.GOOGLE_CLOUD_LOCATION || 'us-central1';

    const vertexAI = new VertexAI({ project, location });
    const model = vertexAI.getGenerativeModel({
        model: 'gemini-2.5-flash',
        systemInstruction: {
            role: 'system',
            parts: [{
                text: `You are a Magic: The Gathering search assistant. 
Convert user queries into structured search parameters.

- If the user is clearly asking for a **specific card** (e.g., "Delver of Secrets", "Questing Beast", "Black Lotus"), ONLY populate the 'name' field with the full card name.
- If the user asks for something more descriptive (e.g., "4 mana green creature"), populate the other fields (colors, type, oracleText, cmc) and leave 'name' empty.
- For flip cards or double-faced cards, just provide the primary name.
- Return a JSON object.` }]
        },
        generationConfig: {
            responseMimeType: 'application/json',
            responseSchema: {
                type: SchemaType.OBJECT,
                properties: {
                    name: { type: SchemaType.STRING },
                    colors: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
                    type: { type: SchemaType.STRING },
                    oracleText: { type: SchemaType.STRING },
                    cmc: { type: SchemaType.NUMBER }
                }
            }
        }
    });

    try {
        const result = await model.generateContent(prompt);
        const text = result.response.candidates?.[0]?.content?.parts?.[0]?.text;

        if (!text) {
            return NextResponse.json({ error: 'Received empty response from Gemini' }, { status: 500 });
        }

        const jsonResponse = JSON.parse(text);
        const scryfallQuery = buildScryfallQuery(jsonResponse);

        return NextResponse.json({ query: scryfallQuery, structured: jsonResponse });
    } catch (err: any) {
        console.error('Gemini error:', err.message);
        return NextResponse.json({ error: 'Failed to process query' }, { status: 500 });
    }
}
