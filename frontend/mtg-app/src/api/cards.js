const BASE_URL =
  process.env.NODE_ENV === "production"
    ? "https://mtg-app-backend-7c170e7e1298.herokuapp.com/api"
    : "http://localhost:5000/api";

export const fetchCards = async (query) => {
  try {
    const res = await fetch(`${BASE_URL}/cards?q=${encodeURIComponent(query)}`);
    const data = await res.json();
    return data;
  } catch (err) {
    console.error('Error fetching cards:', err.message);
    return [];
  }
};
