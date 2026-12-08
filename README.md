# Arcana 🧙‍♂️

A Magic: The Gathering card search app. Describe a card in plain English, like *"4 mana green creature"* or *"Delver of Secrets"*, and Arcana turns it into a Scryfall search and shows the matching cards.

Built as a single **Next.js** app: the UI and the API routes live together in `frontend/`.

---

## ✨ Features

- 🔍 **Natural language search**: OpenAI turns your query into structured search fields, which are converted into a Scryfall query
- 🃏 **Card grid** with newest-printing art, one result per unique card
- 🖼️ **Card profile modal**: mana cost, oracle text, flavor text, rarity, set and artist
- 🎨 **Selectable set art**: pick any printing; defaults to the newest
- 🔄 **Double-faced cards**: flip transform and modal DFCs
- ✨ **Mana symbols** rendered as icons, including inside oracle text

---

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| [Next.js 16](https://nextjs.org/) + React 19 | UI and API routes |
| [Tailwind CSS 4](https://tailwindcss.com/) | Styling |
| [OpenAI](https://platform.openai.com/) | Natural language → structured search (JSON schema output) |
| [Scryfall API](https://scryfall.com/docs/api) | Card data |
| [Cloudflare](https://developers.cloudflare.com/) | Hosting (planned) |

---

## 🗂️ Project Structure

```
MTG-APP/
├── frontend/                  # The Next.js app
│   └── src/
│       ├── app/
│       │   ├── api/ai/        # POST /api/ai    natural language → Scryfall query
│       │   ├── api/cards/     # GET  /api/cards Scryfall search, deduped to newest print
│       │   └── page.tsx       # Home page and card grid
│       ├── components/
│       │   └── CardProfile.tsx
│       └── lib/               # Scryfall client, card helpers, mana symbols, types
│                              # (gemini-test.js is a standalone Gemini experiment, not used by the app)
└── text-files/                # MTG rules and slang references (future RAG work)
```

---

## 🚀 Getting Started

**Prerequisites:** Node.js 20+ and an OpenAI API key.

```bash
git clone https://github.com/damora-code/MTG-APP.git
cd MTG-APP/frontend
npm install
```

Create `frontend/.env` (gitignored):

```env
OPENAI_API_KEY=your_openai_api_key_here
# Optional, defaults to gpt-6.2-sol
# OPENAI_MODEL=gpt-6.2-sol
```

Run it:

```bash
npm run dev     # http://localhost:3000
npm run build   # production build
```

---

## 🔌 API Routes

### `POST /api/ai`

Turns a plain-English prompt into a Scryfall query.

```json
// request
{ "prompt": "4 mana green creature" }

// response
{
  "query": "c:g t:creature cmc=4",
  "structured": { "name": null, "colors": ["g"], "type": "creature", "oracleText": null, "cmc": 4 }
}
```

A specific card name comes back as an exact match, e.g. `!"Delver of Secrets"`.

### `GET /api/cards?q=<scryfall query>`

Searches Scryfall across all printings, newest first, and returns one card per unique card (the newest print). If an exact-name search fails, it retries as a plain search.

---

## 🃏 How It Works

```
User types a query
       │
       ▼
  POST /api/ai ──► OpenAI returns structured fields ──► built into a Scryfall query
       │
       ▼
  GET /api/cards?q=<query> ──► Scryfall
       │
       ▼
  Card grid ──► click a card ──► Card profile (pick printing, flip DFCs)
```

---

## 🚢 Deployment

Moving to **Cloudflare** (Next.js via the OpenNext adapter). Set `OPENAI_API_KEY` as a secret there.

The old GitHub Pages frontend and Heroku Express backend have been retired from this repo; see git history before the consolidation if you need them.

---

## 📄 License

This project is open source. Card data is provided by [Scryfall](https://scryfall.com/) and is subject to their [terms of service](https://scryfall.com/docs/terms). Magic: The Gathering is property of Wizards of the Coast.
