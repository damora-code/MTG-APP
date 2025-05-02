import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

import cardsRoute from './routes/cards.js';
import aiRoute from './routes/ai.js';

dotenv.config();

const app = express();

app.use(cors({
    origin: 'https://damora-code.github.io',
    methods: ['GET', 'POST'],
    credentials: false
  }));

app.use(express.json());

app.get("/", (req, res) => {
    res.send("MTG Backend is live! ------ Try /api/cards?q=angel");
});

app.use('/api/ai', aiRoute); //openai
app.use('/api/cards', cardsRoute); //scryfall

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});