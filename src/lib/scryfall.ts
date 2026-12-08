import axios from 'axios';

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
export const fetchCardsFromScryfall = async (
  query: string,
  params: ScryfallParams = {}
): Promise<ScryfallCard[]> => {
  try {
    const url = new URL('https://api.scryfall.com/cards/search');
    url.searchParams.set('q', query);
    if (params.unique) url.searchParams.set('unique', params.unique);
    if (params.order) url.searchParams.set('order', params.order);
    if (params.direction) url.searchParams.set('direction', params.direction);

    const res = await axios.get(url.toString());
    return res.data.data;
  } catch (err: any) {
    // Scryfall answers a valid query that matches nothing with 404 not_found.
    // That is an empty result, not a failure.
    if (err.response?.status === 404 && err.response.data?.code === 'not_found') {
      return [];
    }
    if (err.response && err.response.data) {
      console.error('Scryfall API error:', err.response.data.details);
      throw new Error(err.response.data.details);
    }
    console.error('Unknown error fetching cards:', err.message);
    throw new Error('Failed to fetch cards from Scryfall');
  }
};
