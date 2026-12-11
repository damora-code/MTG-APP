import { NextRequest, NextResponse } from 'next/server';
import { fetchCardsFromScryfall, ScryfallCard } from '@/lib/scryfall';

const EXACT_NAME = /^!\s*"(.+)"$/;

// We pass unique/order/direction as separate URL params (not encoded into q).
// Exact name: every printing, newest first.
const PRINT_PARAMS = { unique: 'prints', order: 'released', direction: 'desc' };
// Everything else: one entry per card, most played first (EDHREC rank), so a broad
// search like "ramp" opens with the staples instead of the latest set.
const BROWSE_PARAMS = { unique: 'cards', order: 'edhrec' };

// Keep only the first (newest) printing of each card, by oracle_id
function dedupeByOracle(prints: ScryfallCard[]) {
    const seen = new Set<string>();
    return prints.filter((c) => {
        const key = c.oracle_id || c.id;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
}

async function search(query: string, params = BROWSE_PARAMS) {
    return dedupeByOracle(await fetchCardsFromScryfall(query, params));
}

function errorMessage(err: unknown) {
    return err instanceof Error ? err.message : String(err);
}

function scryfallError(err: unknown) {
    return NextResponse.json(
        { error: errorMessage(err) || 'Card search failed', source: 'scryfall' },
        { status: 502 }
    );
}

// Responses: 200 with an array (possibly empty, meaning no cards matched),
// or an error with source 'request' (bad input) or 'scryfall' (search failed).
export async function GET(req: NextRequest) {
    const q = (req.nextUrl.searchParams.get('q') || '').trim();

    if (!q) {
        return NextResponse.json(
            { error: 'Query parameter "q" is required', source: 'request' },
            { status: 400 }
        );
    }

    const exactMatch = q.match(EXACT_NAME);

    try {
        const cards = exactMatch ? await search(q, PRINT_PARAMS) : await search(`(${q})`);
        if (cards.length > 0 || !exactMatch) {
            return NextResponse.json(cards);
        }
    } catch (err) {
        if (!exactMatch) return scryfallError(err);
        console.warn('Exact-name search failed:', errorMessage(err));
    }

    // Exact name found nothing (e.g. !"Valakut"): fall back to a plain search on the name
    try {
        return NextResponse.json(await search(exactMatch[1]));
    } catch (err) {
        console.error('Fallback search failed:', errorMessage(err));
        return scryfallError(err);
    }
}
