# Deploying Arcana to Cloudflare

Arcana runs as one **Cloudflare Worker**: the Next.js page, the `/api/ai` and `/api/cards` routes, and the static files all ship together. The [OpenNext Cloudflare adapter](https://opennext.js.org/cloudflare) (`@opennextjs/cloudflare`) turns the Next.js build into a Worker.

- Live URL: https://arcana.damora.workers.dev
- Worker name: `arcana` (placeholder, see [Renaming](#renaming-the-worker))
- Cloudflare account: personal account (run `npx wrangler whoami` to check)

---

## How secrets work

| Where the app runs | Where `OPENAI_API_KEY` comes from |
|---|---|
| `npm run dev` (localhost:3000) | `.dev.vars` in the repo root |
| `npm run preview` (local Worker, localhost:8787) | `.dev.vars` |
| Live site | Cloudflare secret, set with `npx wrangler secret put OPENAI_API_KEY` |

`src/app/api/ai/route.ts` reads the key with `getCloudflareContext().env.OPENAI_API_KEY`.

**Never put secrets in `.env` files.** OpenNext copies every `.env*` file into the Worker bundle at build time (`.open-next/cloudflare/next-env.mjs`), so a key in `.env` gets uploaded as part of the Worker's code. Both `.dev.vars` and `.env*` are gitignored.

---

## Local setup

```bash
npm install
```

Create `.dev.vars` in the repo root:

```env
OPENAI_API_KEY=your_openai_api_key_here
```

| Command | What it does |
|---|---|
| `npm run dev` | Normal Next.js dev server with hot reload. Use this for day-to-day work. |
| `npm run preview` | Builds the Worker and runs it locally in Cloudflare's runtime (`workerd`). Use this before deploying to catch anything that works in Node but not on Workers. |
| `npm run deploy` | Builds the Worker and uploads it to Cloudflare (live immediately). |
| `npm run upload` | Builds and uploads a new version **without** making it live (for gradual rollouts). |

---

## Files that make it work

| File | Purpose |
|---|---|
| `wrangler.jsonc` | Worker config: name, entry point (`.open-next/worker.js`), static assets folder, `nodejs_compat` flag, logs. |
| `open-next.config.ts` | OpenNext options. Empty for now (no ISR cache needed). |
| `next.config.ts` | `initOpenNextCloudflareForDev()` lets `next dev` read Cloudflare bindings and `.dev.vars`. |
| `public/_headers` | Tells Cloudflare to cache `/_next/static/*` files for a year (their names change on every build). |
| `package.json` scripts | `preview`, `deploy`, `upload`, `cf-typegen`. |
| `.gitignore` | Ignores `.open-next/` (build output), `.wrangler/` (local state), `.dev.vars`. |

---

## Manual deploy, step by step

This is how the first deploy was done (2026-12-08).

1. **Log Wrangler in** (once per computer). This opens a browser to approve access:
   ```bash
   npx wrangler login
   npx wrangler whoami   # check the account name and ID
   ```
2. **Install the adapter and Wrangler** (already in `package.json`):
   ```bash
   npm install @opennextjs/cloudflare
   npm install --save-dev wrangler
   ```
3. **Add the config files** listed above.
4. **Test locally in the Workers runtime:**
   ```bash
   npm run preview
   ```
5. **Check the bundle size.** The Free plan allows 3 MiB compressed; Arcana is about 1 MiB:
   ```bash
   npx wrangler deploy --dry-run   # look for "Total Upload: ... / gzip: ..."
   ```
6. **Set the secret** (paste the key when asked; it can't be read back later):
   ```bash
   npx wrangler secret put OPENAI_API_KEY
   npx wrangler secret list   # shows names only
   ```
7. **Deploy:**
   ```bash
   npm run deploy
   ```
   It prints the URL and a version ID.

---

## Automatic deploys from GitHub (Workers Builds)

With Workers Builds connected, every push or merge to `main` builds and deploys on Cloudflare's Linux build servers. Set it up once in the dashboard. Labels may differ slightly as Cloudflare updates its UI.

1. Cloudflare dashboard → **Workers & Pages** → **arcana** → **Settings** → **Build** → **Connect**.
2. Choose **GitHub**, authorize the Cloudflare app, and give it access to `damora-code/MTG-APP`.
3. Set:
   - **Production branch:** `main`
   - **Build command:** `npx opennextjs-cloudflare build`
   - **Deploy command:** `npx opennextjs-cloudflare deploy`
   - **Root directory:** `/` (the default)
4. For **non-production branch builds**, either turn them off or use `npx opennextjs-cloudflare upload` as the command, which uploads a preview version without making it live.
5. Save. The next push to `main` triggers a build. Watch it under the Worker's **Deployments** tab.

The secret set with `wrangler secret put` stays in place across deploys. You don't need to add it to the build settings, because the build doesn't need the key.

---

## Useful commands

```bash
npx wrangler whoami                 # which account am I using?
npx wrangler deployments list       # recent deploys and version IDs
npx wrangler rollback               # go back to the previous version
npx wrangler tail                   # stream live logs from the Worker
npx wrangler secret list            # secret names (never values)
```

Logs are also in the dashboard under the Worker's **Observability** tab (`observability` is on in `wrangler.jsonc`).

---

## Renaming the Worker

The Worker name sets the URL (`<name>.damora.workers.dev`). To rebrand:

1. Change `"name"` **and** the `services[0].service` value in `wrangler.jsonc` (they must match).
2. Deploy. This creates a **new** Worker; set the secret again on it with `wrangler secret put`.
3. Delete the old Worker in the dashboard when you're done.

A custom domain can be added later under the Worker's **Settings → Domains & Routes**.

---

## Problems hit during setup, and fixes

| Problem | Cause | Fix |
|---|---|---|
| `npm install @opennextjs/cloudflare` failed (ERESOLVE) | The adapter requires Next.js >= 16.4.5 | Upgraded Next.js to 16.5.1 |
| `/api/ai` returned "Connection error." in preview | OpenAI SDK v4's default Node HTTP client doesn't work on Workers | Pass `fetch: (input, init) => globalThis.fetch(input, init)` to `new OpenAI()` |
| `axios` is a risk on Workers | Same Node HTTP dependency | Replaced with built-in `fetch` in `lib/scryfall.ts` |
| AI worked live with no secret set | OpenNext bundled `.env` into the Worker | Moved the key to `.dev.vars`, read it via `getCloudflareContext()` |
| Scryfall sometimes returns "You are being rate-limited" on the live site | Workers send requests from IP addresses shared with other Cloudflare customers | Wait it out. If it keeps happening, move the card search to the browser (each visitor uses their own IP) or cache results |
| `npx wrangler` crashed with `MODULE_NOT_FOUND` | Corrupted copy in npm's `_npx` cache | Delete that folder under `%LOCALAPPDATA%\npm-cache\_npx\` and rerun |
| `npm run dev` said "Unable to acquire lock" | A previous dev or preview server was still running in the background | Stop leftover `node`/`workerd` processes (Task Manager, or `Stop-Process` in PowerShell) |

On Windows, OpenNext says "Windows full support is not guaranteed". Builds and deploys worked here, but Workers Builds (Linux) is the safer place to build.
