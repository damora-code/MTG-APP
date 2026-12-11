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
  [key: string]: any;
}

interface ScryfallParams {
  unique?: string;
  order?: string;
  direction?: string;
}

/**
 * Fetches cards from the Scryfall search API.
 * @param query   The search expression (only this part is URL-encoded as q=)
 * @param params  Optional extra URL parameters (unique, order, direction) sent as separate query params
 */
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

  let res: Response;
  try {
    res = await fetch(url, { headers: SCRYFALL_HEADERS });
  } catch (err) {
    console.error('Network error fetching cards:', err instanceof Error ? err.message : err);
    throw new Error('Failed to fetch cards from Scryfall');
  }

  const body = await res.json().catch(() => null);

  if (res.ok) return body?.data ?? [];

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
