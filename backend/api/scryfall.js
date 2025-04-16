import axios from 'axios';

export const fetchCardsFromScryfall = async (query) => {
  try {
    const res = await axios.get(`https://api.scryfall.com/cards/search?q=${encodeURIComponent(query)}`);
    return res.data.data; // returns array of card objects
  } catch (err) {
    console.error('Error fetching cards:', err.message);
    throw new Error('Failed to fetch cards from Scryfall');
  }
};
