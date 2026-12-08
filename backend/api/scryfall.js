import axios from 'axios';

export const fetchCardsFromScryfall = async (query, pageUrl = null) => {
  try {
    let url;
    if (pageUrl) {
      // Use the next_page URL provided by Scryfall
      url = pageUrl;
    } else {
      // Build initial search URL
      url = `https://api.scryfall.com/cards/search?q=${encodeURIComponent(query)}`;
    }
    
    const res = await axios.get(url);
    return {
      data: res.data.data,
      has_more: res.data.has_more,
      next_page: res.data.next_page || null
    };
  } catch (err) {
    // Handle Scryfall API errors gracefully
    if (err.response && err.response.data) {
      console.error('Scryfall API error:', err.response.data.details);
      throw new Error(err.response.data.details);
    }
    console.error('Unknown error fetching cards:', err.message);
    throw new Error('Failed to fetch cards from Scryfall');
  }
};
