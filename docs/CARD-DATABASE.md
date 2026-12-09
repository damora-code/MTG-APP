# Card database, tags and RAG: plan and decisions

**Status:** Accepted, not started (2026-12-08). Eval set comes first.
**Owner:** Daniel Morales

Arcana will keep its own copy of the Magic card data in Cloudflare D1, refreshed daily by a scheduled GitHub Actions job. Search queries run against it instead of calling Scryfall live. Strategy tags and, if it proves itself on the eval set, a vector (RAG) index build on top of it.

---

## 1. Why

**Speed and reliability.** Scryfall's `/cards/search` endpoint has a hard limit of **2 requests per second**. One HTTP 429 response blocks access for **30 seconds**, and repeated 429s can lead to a temporary or permanent ban ([rate limits](https://scryfall.com/docs/api/rate-limits)). The live Worker sends requests from IP addresses shared with other Cloudflare customers, and it was rate-limited during testing on 2026-12-08 after only a few requests. Scryfall's own guidance: *"If you need to rapidly look up card names… you must use the bulk data files"*, and cache downloaded data *"at least for 24 hours."*

**Better AI translation.** Scryfall's community **oracle tags** (for example `ramp`, which covers 583 cards) are now a bulk download. With them, strategy phrases like "sac outlets", "board wipes" or "stuff that makes treasure" map to curated card lists instead of a guess at the rules text. Embeddings (RAG) cover phrases no tag matches.

**Caching, stable evals, future features.** Popular searches can be cached at the edge. The eval set runs against a fixed data snapshot. Deck building, "cards like this" and favorites all need our own card IDs.

## 2. Decisions

| # | Decision | Chosen | Why |
|---|---|---|---|
| 1 | Order of work | **Eval set first** | Every later phase must show a gain on it before shipping |
| 2 | Database | **Cloudflare D1** (SQLite, FTS5 full-text search, JSON functions) | Same platform as the app, no egress fees, free tier covers phase 1 |
| 3 | Updater | **GitHub Actions on a schedule** | Free for public repos, a full Linux machine (no 128 MB Worker memory limit), logs and reruns in GitHub |
| 4 | Plan | **Workers Paid ($5/month) is OK** | Needed from phase 2 (tag import write volume) and for Vectorize in phase 3 |
| 5 | Printings / art picker | **Keep calling Scryfall from the browser** (default, can revisit) | Each visitor uses their own IP; avoids importing `default_cards` (78 MB gzip) |
| 6 | Managed RAG (AI Search) | **No** | About $6.75/month at 10k queries and only 5 filter fields; our own Vectorize setup costs cents |

## 3. Source data (checked 2026-12-08)

From `https://api.scryfall.com/bulk-data`. Files are gzipped JSONL on `*.scryfall.io`, which has no rate limits, and are refreshed daily.

| File | Contents | Size (gzip) | Use |
|---|---|---|---|
| `oracle_cards` | One object per Oracle ID: 39,412 total, **33,550** paper cards after dropping tokens, art series, emblems, planes and schemes | 24.4 MB | Core `cards` table |
| `oracle_tags` | 4,608 tags (4,467 with cards), **241,936** card-tag links, with descriptions and parent/child IDs (e.g. `removal` has 25 child tags) | 5.9 MB | `tags`, `card_tags` |
| `rulings` | Rulings keyed by `oracle_id` | 5.3 MB | Phase 4 |
| `default_cards` | Every English printing | 77.6 MB | Not imported (decision 5) |
| `all_cards` | Every printing in every language | 389.4 MB | No |

Card rules text averages about 51 tokens (name + type + Oracle text), about 1.7M tokens for the whole pool.

**Scryfall data rules** ([API docs](https://scryfall.com/docs/api)) that apply to us:
- Software must "create additional value"; no simply repackaging, republishing or proxying the data.
- No paywall, and no payment, sign-up or follow required to access card data.
- Card images must not be cropped, altered, watermarked or distorted; `art_crop` needs the artist and copyright shown nearby. We keep hotlinking Scryfall's image CDN.
- Prices are "dangerously stale after 24 hours". We don't store prices for now.
- API requests need an accurate `User-Agent` and an `Accept` header.

## 4. Architecture

```
GitHub Actions (daily cron)
  └─ download oracle_cards + oracle_tags (scryfall.io, no rate limit)
  └─ diff against last snapshot (content hash per card)
  └─ write changes ──► D1  (cards, cards_fts, tags, card_tags, sync_state)
  └─ embed changed text (Workers AI) ──► Vectorize   [phase 3]
  └─ post summary ──► Trello comment                 [phase 4]

Browser ──► /api/ai  (OpenAI via AI Gateway, cached)  ──► structured filters (JSON)
        ──► /api/cards (filters ──► SQL on D1, cached; Scryfall query as fallback)
        ──► Scryfall API from the browser for printings in card details
```

### 4.1 Tables (sketch)

```sql
cards (
  oracle_id TEXT PRIMARY KEY, name TEXT, mana_cost TEXT, cmc REAL,
  type_line TEXT, oracle_text TEXT,
  color_bits INTEGER, identity_bits INTEGER,      -- W=1 U=2 B=4 R=8 G=16
  keywords TEXT,                                   -- JSON array
  power TEXT, toughness TEXT, loyalty TEXT,
  layout TEXT, faces TEXT,                         -- JSON, any number of faces
  legalities TEXT,                                 -- JSON
  rarity TEXT, released_at TEXT, edhrec_rank INTEGER, game_changer INTEGER,
  image_normal TEXT, image_back TEXT, scryfall_uri TEXT,
  content_hash TEXT, updated_at TEXT
)
cards_fts   -- FTS5 over name, type_line, oracle_text (incl. all faces)
tags        (id TEXT PRIMARY KEY, slug TEXT, label TEXT, description TEXT, parent_ids TEXT)
card_tags   (oracle_id TEXT, tag_id TEXT, PRIMARY KEY (oracle_id, tag_id))
sync_state  (key TEXT PRIMARY KEY, value TEXT)    -- last bulk timestamps, counts
```

Color identity "within Gruul" becomes `identity_bits & ~(8|16) = 0`; "contains red and green" becomes `color_bits & (8|16) = (8|16)`.

### 4.2 Search

The AI already returns structured JSON. The model's output grows to cover what the eval set needs: colors vs color identity, exact or bounded mana value, types, keywords (has haste vs grants haste), legality, tags, free text. `/api/cards` compiles that into SQL, with parameters only and never string-built SQL. Anything we can't express yet falls back to the Scryfall query string, so nothing regresses.

### 4.3 Tags

The model gets a short list of the most useful tags (with descriptions) in its prompt and returns tag slugs. Parent/child links let `removal` include its 25 child tags. A cheap version of this, the prompt emitting `otag:` for Scryfall, runs in phase 0 to measure the value of tags before any database exists.

### 4.4 RAG (phase 3, only if it beats phase 2 on the eval set)

- Embed `name + type_line + oracle_text (+ tag labels)` per card with Workers AI `@cf/baai/bge-base-en-v1.5` (768 dimensions, 512-token input).
- Vectorize metadata indexes (max 10, string/number/boolean, 64 bytes each): `w, u, b, r, g` (identity booleans), `cmc`, `primary_type`, `commander_legal`, `game_changer`. Filters: `$eq $ne $in $nin $lt $lte $gt $gte`.
- Metadata indexes must exist **before** vectors are inserted.
- The model splits a request into hard filters (SQL/metadata) plus a semantic phrase (vector query). Results merge with tag and full-text matches.
- `topK` max is 50 when returning metadata.

### 4.5 Caching

- `/api/cards` responses cached at the edge by normalized filters, invalidated by the data version stored in `sync_state`.
- OpenAI calls routed through **AI Gateway** with caching for identical prompts (TTL 60 s to 1 month) and an optional per-gateway rate limit.

## 5. Updater (GitHub Actions)

Daily at a fixed UTC time (Scryfall regenerates files around 22:00 UTC):

1. Read `https://api.scryfall.com/bulk-data` (one API request). Stop if `updated_at` for both files matches `sync_state`.
2. Stream `jsonl_download_uri` for `oracle_cards` and `oracle_tags`. Field names change: on 2026-12-08 the index used `jsonl_download_uri` and `compressed_size`, not the older `download_uri`/`size`. Validate the shape and fail loudly.
3. Slim each card, compute `content_hash` over gameplay fields, compare with D1.
4. Write inserts, updates and deletes in batches. D1 limits: 100 KB per statement, 100 bound parameters per query, 30 s per query; write in chunks of about 1,000 rows.
5. Phase 3: re-embed only cards whose text changed (Vectorize upsert up to 5,000 per HTTP request).
6. Record counts and timestamps in `sync_state`. Fail the job, and so email you through GitHub, on errors or suspicious drops (for example, more than 2% of cards deleted).
7. Phase 4: comment a summary on Trello ("142 new cards from XYZ, 3 Oracle text changes"), optionally with a model-written one-line role for each new card.

Secrets in GitHub: `CLOUDFLARE_API_TOKEN` (D1 edit, Vectorize edit, Workers AI), `CLOUDFLARE_ACCOUNT_ID`. A manual "run now" button (`workflow_dispatch`) for testing and new set releases.

Write volume: a normal day changes tens of rows. The **first** import writes about 33.5k cards + FTS rows + 241,936 tag links. The tag import exceeds D1's free 100k writes/day, which is why phase 2 needs the Paid plan.

## 6. Costs (Cloudflare docs, 2026-12-08)

| Item | Free plan | Paid plan ($5/month per account) | Our estimate |
|---|---|---|---|
| D1 storage | 500 MB per database | 10 GB per database, 5 GB included | Tens of MB |
| D1 reads | 5M rows/day | 25 billion/month included | Within limits |
| D1 writes | 100k rows/day | 50M/month included | First tag import needs Paid |
| Vectorize stored | 5M dimensions | 10M included, then $0.05 per 100M | 33.5k × 768 = 25.8M → about $0.01/month |
| Vectorize queries | 30M dimensions/month | 50M included, then $0.01 per million | 10k queries → $0 |
| Workers AI embeddings | 10k neurons/day free | $0.011 per 1k neurons | About $0.19 once (bge-base), cents per month |
| AI Gateway | Free | Free | $0 |
| GitHub Actions | Free for public repos | | $0 |
| OpenAI | Capped at $10/month (unchanged) | | |

**Total:** phases 0 and 1 cost $0. From phase 2: **about $5/month**, essentially the Paid plan fee.

## 7. Risks

| Risk | Mitigation |
|---|---|
| We reimplement search semantics (color identity, ranges, legality…) | Scryfall fallback for unsupported filters; eval set catches regressions |
| Data up to 24 h behind (new set previews a day late) | Manual "run now" in Actions on release days |
| Scryfall changes bulk fields or schema | Shape validation, job fails loudly, keeps the last good data |
| D1 is single-region (latency far from the primary) | Measure in phase 1; enable read replication (no extra charge) if needed |
| Bad import wipes data | Refuse large deletes; D1 Time Travel restores (7 days Free, 30 days Paid) |
| Scryfall terms | We add value (AI search), no paywall, unmodified images, no stale prices |

## 8. Phases

| Phase | Scope | Exit criteria |
|---|---|---|
| **0** | Eval set; `otag:` in the prompt as a cheap tag baseline | Baseline scores recorded |
| **1** | D1 schema, first import, daily GitHub Actions updater, `/api/cards` on D1 with Scryfall fallback | Eval accuracy no worse; search latency lower; no Scryfall search calls for supported queries |
| **2** | Workers Paid; tags in D1 and in the translation; edge caching and AI Gateway | Eval improves on strategy phrases |
| **3** | Vectorize RAG with metadata filters | Beats phase 2 on the eval set, or it doesn't ship |
| **4** | Updater extras: Trello summary, new-card role summaries, rulings | Nice to have |

## 9. Open questions

- Import every printing (`default_cards`) so the art picker no longer needs Scryfall? (Default: no.)
- Which tags go into the prompt (all 4,467 is too many)? Pick by eval results and tag size.
- Embedding model: bge-base (768 dimensions) vs a cheaper or newer model, decided by the eval set.
