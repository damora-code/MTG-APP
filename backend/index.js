import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

import cardsRoute from './routes/cards.js';


dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

app.use('/api/cards', cardsRoute);

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});