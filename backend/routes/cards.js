import { Router } from 'express';
import { fetchCardsFromScryfall } from '../api/scryfall.js';


const router = Router();

router.get('/', async (req, res) => {
    const { q = 'lightning bolt' } = req.query;
  
    try {
      const cards = await fetchCardsFromScryfall(q);
      res.json(cards);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  
  export default router;