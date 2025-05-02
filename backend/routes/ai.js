import express from 'express';
import OpenAI from 'openai';
import dotenv from 'dotenv';

dotenv.config();

const router = express.Router();
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

router.post('/', async (req, res) => {
  const { prompt } = req.body;

  if (!prompt) {
    return res.status(400).json({ error: 'Prompt is required' });
  }

  try {
    const chatResponse = await openai.chat.completions.create({
      model: 'gpt-4',
      messages: [
        {
          role: 'system',
          content: `You are a Magic: The Gathering search assistant. 
Convert user queries into Scryfall-compatible search strings.

- If the user is clearly asking for a **specific card** (e.g., "Funeral Room", "Teferi, Hero of Dominaria"), return: !"Card Name"
- If the user asks for something more descriptive (e.g., "4 mana enchantment to reanimate"), return something like: type:enchantment cmc=4 o:reanimate
- Only return the query string. Do NOT explain it.`,

        },
        {
          role: 'user',
          content: prompt
        }
      ],
      temperature: 0.2
    });

    const scryfallQuery = chatResponse.choices[0].message.content.trim();
    res.json({ query: scryfallQuery });

  } catch (err) {
    console.error('OpenAI error:', err.message);
    res.status(500).json({ error: 'Failed to process query' });
  }
});

export default router;
