import { NextRequest, NextResponse } from 'next/server';
import { fetchCardsFromScryfall } from '@/lib/scryfall';

export async function GET(req: NextRequest) {
    const searchParams = req.nextUrl.searchParams;
    let q = searchParams.get('q') || '';

    if (!q) {
        return NextResponse.json({ error: 'Query parameter "q" is required' }, { status: 400 });
    }

    try {
        // unique=prints returns every printing sorted by release date (newest first).
        // We pass unique/order/direction as separate URL params (not encoded into q).
        // Then deduplicate by oracle_id to get one card per unique identity, using the newest print's image.
        const isExact = /^!\s*"/.test(q.trim());
        const baseQuery = isExact ? q : `(${q})`;

        const allPrints = await fetchCardsFromScryfall(baseQuery, {
            unique: 'prints',
            order: 'released',
            direction: 'desc',
        });

        // Keep only the first (newest) occurrence of each unique oracle_id
        const seen = new Set<string>();
        const cards = allPrints.filter((c: any) => {
            const key = c.oracle_id || c.id;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
        });

        return NextResponse.json(cards);


    } catch (err: any) {
        console.warn('Primary fetch failed:', err.message);

        // If query is an exact match that failed (e.g., !"Valakut"), fall back to plain search
        const exactMatch = q.match(/^!\s*"(.+)"$/);
        if (exactMatch) {
            const fallbackQuery = exactMatch[1];
            console.log('Retrying as fallback plain search:', fallbackQuery);

            try {
                const fallbackCards = await fetchCardsFromScryfall(fallbackQuery);
                return NextResponse.json(fallbackCards);
            } catch (fallbackErr: any) {
                console.error('Fallback also failed:', fallbackErr.message);
            }
        }

        return NextResponse.json({ error: err.message }, { status: 500 });
    }
}
