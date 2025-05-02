import axios from 'axios';

export const fetchCardsFromScryfall = async (query) => {
  try {
    const res = await axios.get(`https://api.scryfall.com/cards/search?q=${encodeURIComponent(query)}`);
    return res.data.data;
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
