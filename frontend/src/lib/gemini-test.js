const { VertexAI } = require('@google-cloud/vertexai');

// 1. Define the helper OUTSIDE so it's reusable
function buildScryfallQuery(data) {
    console.log("Checking data received by helper:", data); // DEBUG LINE
    const parts = [];

    // Check colors (handle 'color' or 'colors')
    const colorVal = data.colors || data.color;
    if (colorVal && colorVal.length > 0) {
        parts.push(`c:${colorVal.join('').toLowerCase()}`);
    }

    if (data.type) parts.push(`t:${data.type}`);

    // Handle 'oracleText' or 'text' or 'oracle_text'
    const textVal = data.oracleText || data.text || data.oracle_text;
    if (textVal) parts.push(`o:"${textVal}"`);

    if (data.cmc !== undefined) parts.push(`cmc=${data.cmc}`);

    return parts.join(' ');
}

async function testGemini() {
    console.log("Starting Gemini Request..."); // Log this to see if the script even starts

    const vertexAI = new VertexAI({ project: 'mtg-app-488016', location: 'us-central1' });
    const model = vertexAI.getGenerativeModel({
        model: 'gemini-2.0-flash',
        generationConfig: {
            responseMimeType: 'application/json',
            // THIS FORCES THE AI TO USE THESE EXACT KEYS
            responseSchema: {
                type: "object",
                properties: {
                    colors: { type: "array", items: { type: "string" } },
                    type: { type: "string" },
                    oracleText: { type: "string" },
                    cmc: { type: "number" }
                }
            }
        }
    });

    const prompt = "A 4 mana green creature that draws cards";

    try {
        const result = await model.generateContent(prompt);

        // Check if response exists
        const text = result.response.candidates[0].content.parts[0].text;
        if (!text) {
            console.log("⚠️ Received empty text from Gemini");
            return;
        }

        const jsonResponse = JSON.parse(text);
        console.log("🤖 AI Structured Output:", jsonResponse);

        const scryfallString = buildScryfallQuery(jsonResponse);
        console.log("🔗 Final Scryfall Query:", scryfallString);

    } catch (err) {
        console.error("❌ ERROR:", err.message);
    }
}

// 2. CRITICAL: Top-level catch to ensure errors are printed
testGemini().catch(console.error);