import axios from 'axios';

const BASE_URL = 'http://localhost:5000/api/cards';

export const fetchCards = async (query) => {
  try {
    const response = await axios.get(`${BASE_URL}?q=${encodeURIComponent(query)}`);
    return response.data;
  } catch (err) {
    console.error('Error fetching cards:', err.message);
    return [];
  }
};
