export interface ScryfallCard {
  id: string;
  name: string;
  oracle_id?: string;
  mana_cost?: string;
  type_line?: string;
  oracle_text?: string;
  image_uris?: {
    normal: string;
    small: string;
    large: string;
    art_crop: string;
  };
  [key: string]: unknown;
}

interface ScryfallParams {
  unique?: string;
  order?: string;
  direction?: string;
}

// Temporary until searches read from D1. Cache before deduplication so the
// grid and printing picker can reuse the same exact-name response.
const SEARCH_TTL_SECONDS = 3 * 60 * 60;

// Scryfall asks API clients to send a User-Agent and Accept header
const SCRYFALL_HEADERS = {
  'User-Agent': 'deepScry/0.1 (MTG card search)',
  Accept: 'application/json',
};

export const fetchCardsFromScryfall = async (
  query: string,
  params: ScryfallParams = {}
): Promise<ScryfallCard[]> => {
  const url = new URL('https://api.scryfall.com/cards/search');
  url.searchParams.set('q', query);
  if (params.unique) url.searchParams.set('unique', params.unique);
  if (params.order) url.searchParams.set('order', params.order);
  if (params.direction) url.searchParams.set('direction', params.direction);

  const key = url.href;
  let cache: Cache | undefined;
  try {
    cache = await globalThis.caches?.open('scryfall-search-v1');
    const hit = await cache?.match(key);
    if (hit) {
      const cards = await hit.json();
      if (Array.isArray(cards)) return cards;
    }
  } catch (err) {
    console.warn('Scryfall cache read failed', err);
  }

  let res: Response;
  try {
    res = await fetch(url, { headers: SCRYFALL_HEADERS, cache: 'no-store' });
  } catch (err) {
    console.error('Network error fetching cards:', err instanceof Error ? err.message : err);
    throw new Error('Failed to fetch cards from Scryfall');
  }

  const body = await res.json().catch(() => null);

  if (res.ok) {
    if (!Array.isArray(body?.data)) throw new Error('Invalid Scryfall search response');
    if (cache && res.status === 200) {
      try {
        await cache.put(key, Response.json(body.data, {
          headers: { 'Cache-Control': `public, max-age=${SEARCH_TTL_SECONDS}` },
        }));
      } catch (err) {
        console.warn('Scryfall cache write failed', err);
      }
    }
    return body.data;
  }

  // Scryfall answers a valid query that matches nothing with 404 not_found.
  // That is an empty result, not a failure.
  if (res.status === 404 && body?.code === 'not_found') return [];

  // Rate limited. Scryfall's own message is a warning meant for developers, so show a plain one.
  if (res.status === 429) {
    console.error('Scryfall rate limit hit:', body?.details);
    throw new Error('Card search is busy right now. Please wait a minute and try again.');
  }

  const details = body?.details || `Scryfall returned HTTP ${res.status}`;
  console.error('Scryfall API error:', details);
  throw new Error(details);
};
