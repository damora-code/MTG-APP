import { Router } from 'express';
import { fetchCardsFromScryfall } from '../api/scryfall.js';

const router = Router();

router.get('/', async (req, res) => {
  let { q = '', pageUrl = null } = req.query;

  try {
    const result = await fetchCardsFromScryfall(q, pageUrl);
    return res.json({
      data: result.data,
      has_more: result.has_more,
      next_page: result.next_page
    });
  } catch (err) {
    console.warn('Primary fetch failed:', err.message);

    // if query is an exact match that failed (e.g., !"Valakut"), fall back to plain search
    const exactMatch = q.match(/^!\s*"(.+)"$/);
    if (exactMatch) {
      const fallbackQuery = exactMatch[1]; // get "Valakut" instead from !"Valakut"
      console.log('Retrying as fallback plain search:', fallbackQuery);

      try {
        const result = await fetchCardsFromScryfall(fallbackQuery);
        return res.json({
          data: result.data,
          has_more: result.has_more,
          next_page: result.next_page
        });
      } catch (fallbackErr) {
        console.error('Fallback also failed:', fallbackErr.message);
      }
    }

    res.status(500).json({ error: err.message });
  }
});

export default router;
