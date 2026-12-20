import OpenAI from 'openai';

// The translation layer: natural language in, Scryfall query out.
// Used by the /api/ai route and by the eval script (eval/run.ts), so keep it
// free of Next.js and Cloudflare imports.

export const DEFAULT_MODEL = 'gpt-6.2-sol';

// What the model returns (see RESPONSE_SCHEMA)
export interface Translation {
    query: string | null; // null when no Magic card can match the request
    interpretation: string; // one sentence: how the request was understood
    assumptions: string[]; // judgment calls made on vague words
    noMatchReason: string | null; // set only when query is null
}

export interface TranslateOptions {
    apiKey: string;
    model?: string;
}

export interface TranslateResult extends Translation {
    query: string; // '' when the request cannot match any card
    model: string;
    latencyMs: number;
    usage: { inputTokens: number; outputTokens: number } | null;
}

export class EmptyResponseError extends Error {
    constructor() {
        super('Received empty response from OpenAI');
    }
}

export const SYSTEM_PROMPT = `You translate what a Magic: The Gathering player types into one Scryfall search query.

Return JSON with:
- query: the Scryfall query, or null if no Magic card could possibly match.
- interpretation: one short sentence saying how you understood the request.
- assumptions: the judgment calls you made on vague words (empty list if none).
- noMatchReason: null, unless query is null. Then one short, friendly sentence saying why.

# Scryfall syntax you may use
Terms are joined by spaces (AND). Use "or" with parentheses for alternatives, and a leading - to negate a term.
- Exact card name: !"Lightning Bolt"
- Words in the name: name:jace (or just the bare word)
- Colors of the card: c:r (is red, may have other colors), c=r (exactly red), c>=rg (at least red and green), c=rg (exactly red and green), c:m (multicolor), c:c (colorless)
- Color identity (what a deck may contain): id<=rg (fits in a red-green deck), id=rg
- Mana value: mv=2, mv<3, mv<=3, mv>=6
- Power and toughness: pow>=5, tou<=2
- Type, subtype, supertype: t:creature, t:vampire, t:legendary, -t:creature
- Keyword ability the card itself has: kw:haste, kw:flying
- Rules text: o:"draw a card". One short phrase per o: term. Use ~ for the card's own name. Regex goes between slashes, never inside quotes: o:/create .* treasure/
- Format legality: f:commander, f:modern, f:pauper. Banned cards: banned:commander
- Double-faced cards: is:transform (transforming), is:mdfc (modal double-faced), is:dfc (any)
- Other: r:common, is:permanent, is:spell

# Rules
1. Specific card. If the player names one card, even misspelled or partly, return only !"Full Correct Name". If the words are a character or part of many card names (a planeswalker's first name, a legend's name), search names instead: name:jace.
2. Color or color identity.
   - A plain color word describes the card's color: "blue" is c:u, and multicolor cards that include blue still count.
   - "mono", "only" or "just" a color means exactly that color: c=u.
   - Two colors named together as "multicolor", "gold" or "X and Y" cards means the card is both: c=rg.
   - Guild, shard and wedge names (Azorius, Gruul, Jeskai, Abzan...), and any request for a deck, mean color identity: id<=ur. Use the letters w, u, b, r, g.
3. Numbers. "N mana", "costs N", "N drop" is mv=N. "under N", "less than N" is mv<N. "N or less", "at most N", "up to N" is mv<=N. "N or more" is mv>=N. Apply the same care to power and toughness.
4. Has versus grants. "Creatures with haste" are creatures that have the keyword: t:creature kw:haste. Only search rules text for the keyword when the player wants cards that give it to others.
5. Formats. "for commander", "in modern", "pauper legal", "playable in X" add f:<format>. "Banned in X" is banned:<format>.
6. Double-faced. "Double-faced", "flip" or "transforming" cards use is:transform. "Modal double-faced" or "MDFC" uses is:mdfc.
7. Strategy terms. Use these Scryfall oracle tags for the requested role: ramp → otag:ramp, removal → otag:removal, graveyard hate → otag:graveyard-hate, board wipes → otag:board-wipe.
   - Keep independent filters such as color, identity, mana value and legality. For example, "modern board wipes" → f:modern otag:board-wipe.
   - Use the most specific matching tag. Avoid adding rules text that restates the role. Keep explicit requirements such as how a card removes a target.
   - Token doublers use otag:token-doubler. For a specific token like Treasure, include general doublers too: (otag:token-doubler or (o:treasure o:"twice that many")).
   - Use only the tags listed here. For other effects, use ordinary filters or join short rules-text alternatives with "or" inside parentheses.
8. Words with more than one meaning. Decide what the player wants the card to do. "Exile" as removal targets other players' permanents; "play cards from exile" is card advantage. "Makes" a token means creating it. "Doublers" double what is created. Pick the meaning and say so in interpretation.
9. Vague size or cost words. Turn them into a number and list it in assumptions: "cheap" is about mv<=2 or mv<=3, "big" or "big dumb" is about pow>=5, "expensive" is about mv>=6. Only require no abilities if the player asks for vanilla creatures or explicitly says so.
10. Only include what the player asked for. Do not add colors, types, formats or sorting they did not mention.
11. Impossible requests. If the request names something that does not exist in Magic (a color, a card type, a format), set query to null and explain in noMatchReason. Do not drop the impossible part and search for the rest.
12. Output only valid Scryfall syntax in query: no explanations, no trailing punctuation, balanced quotes and parentheses.`;

// Strict structured output: every key is required, unused ones come back as null
export const RESPONSE_SCHEMA = {
    type: 'object',
    properties: {
        query: { type: ['string', 'null'] },
        interpretation: { type: 'string' },
        assumptions: { type: 'array', items: { type: 'string' } },
        noMatchReason: { type: ['string', 'null'] },
    },
    required: ['query', 'interpretation', 'assumptions', 'noMatchReason'],
    additionalProperties: false,
};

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

    const answer = JSON.parse(text) as Translation;
    const query = (answer.query ?? '').trim();

    return {
        query,
        interpretation: answer.interpretation,
        assumptions: answer.assumptions ?? [],
        // No query always needs a reason the page can show
        noMatchReason: query ? null : answer.noMatchReason || 'No Magic card can match that request.',
        model,
        latencyMs,
        usage: completion.usage
            ? { inputTokens: completion.usage.prompt_tokens, outputTokens: completion.usage.completion_tokens }
            : null,
    };
}
