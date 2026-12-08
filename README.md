# Arcana 🧙‍♂️

A Magic: The Gathering card search app. Describe a card in plain English, like *"4 mana green creature"* or *"Delver of Secrets"*, and Arcana turns it into a Scryfall search and shows the matching cards.

Built as a single **Next.js** app: the UI and the API routes live together in one project at the repo root.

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

## 🗂️ Where to Look

All app code is in `src/`.

| I want to change... | File | Look for |
|---|---|---|
| How a search runs (AI call, then card fetch) | `app/page.tsx` | `handleSearch` |
| The results grid, card tiles, DFC flip on tiles | `app/page.tsx` | `CardDisplay` |
| Loading placeholders | `app/page.tsx` | `CardSkeleton` |
| Title, search bar, empty state, page layout | `app/page.tsx` | `Home` (JSX) |
| AI prompt, model, output fields | `app/api/ai/route.ts` | `SYSTEM_PROMPT`, `RESPONSE_SCHEMA`, `OPENAI_MODEL` |
| How AI fields become a Scryfall query | `app/api/ai/route.ts` | `buildScryfallQuery` |
| Search results: newest print, one per card, exact-name fallback | `app/api/cards/route.ts` | `GET` |
| The raw Scryfall search call | `lib/scryfall.ts` | `fetchCardsFromScryfall` |
| Card detail modal: printings picker, flavor/artist per print, flip, close | `components/CardProfile.tsx` | `CardProfile` |
| Mana symbols in costs and rules text | `lib/manaConverter.tsx` | `useManaSymbols`, `useOracleText` |
| Pulling fields off single vs double-faced cards | `lib/cardData.ts` | `extractCardData` |
| Card data shape | `lib/types.ts` | `Card`, `CardFace` |
| Browser tab title, fonts | `app/layout.tsx` | `metadata` |

**Not part of the running app:**
- `lib/gemini-test.js`: standalone Gemini (Vertex AI) experiment, run with `node src/lib/gemini-test.js`. Kept for reference.
- `text-files/`: MTG Comprehensive Rules (Feb 27, 2026) and a slang glossary, staged for future RAG work. Nothing reads them yet.

### Known gaps

- **Deck / Proxy / Favorite buttons** in `CardProfile.tsx` are placeholders with no handlers.
- **One page of results.** `fetchCardsFromScryfall` reads only Scryfall's first page (up to 175 cards).
- **Font:** `globals.css` overrides the Geist font with Arial, and the page `description` in `layout.tsx` is still the Next.js default.
- **Search fields are limited** to name, colors, type, rules text and mana value. Rarity, power/toughness, format and set can't be searched yet.

---

## 🚀 Getting Started

**Prerequisites:** Node.js 20+ and an OpenAI API key.

```bash
git clone https://github.com/damora-code/MTG-APP.git
cd MTG-APP
npm install
```

Create `.env` in the repo root (gitignored):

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

A specific card name comes back as an exact match, e.g. `!"Delver of Secrets"`. Errors come back as `{ "error", "source": "ai" }`.

### `GET /api/cards?q=<scryfall query>`

Searches Scryfall across all printings, newest first, and returns one card per unique card (the newest print). If an exact-name search fails or finds nothing, it retries as a plain search on the name.

- `200` with an array of cards. An empty array means the query was valid but nothing matched.
- `400` with `{ "error", "source": "request" }` when `q` is missing.
- `502` with `{ "error", "source": "scryfall" }` when Scryfall rejects the query or the request fails.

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
