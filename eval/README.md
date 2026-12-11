# Search eval

Scores the translation layer (`src/lib/translate.ts`) against a fixed set of phrases, so any change to the prompt, the model, tags or the card database can be compared with a number instead of a feeling.

## Run it

```bash
npm run eval                      # all cases
npm run eval -- --only red-vampires,board-wipes
npm run eval -- --model <name>    # try another model
npm run eval -- --save-baseline   # full run, also overwrites eval/baseline.json
npm run eval -- --check-cases     # verify the card names in cases.json (no AI calls)
npm run eval -- --no-cache        # ignore cached Scryfall responses
```

Needs Node 24 or later (it runs the TypeScript file directly) and `OPENAI_API_KEY` in `.dev.vars`. A full run makes one AI call per case.

**PowerShell:** `npm run eval -- --flag` can drop the `--`, so the flag never reaches the script. Call the script directly instead, for example `node eval/run.ts --save-baseline`. It prints one harmless module warning that the npm script hides.

## What a case looks like

```json
{ "id": "red-haste-under-3", "category": "core",
  "prompt": "red creatures with haste under 3 mana",
  "expect": {
    "constraints": { "colorsInclude": "R", "typeIncludes": ["Creature"], "keywordsAll": ["Haste"], "mvLt": 3 },
    "mustInclude": ["Goblin Guide", "Monastery Swiftspear", "Raging Goblin"],
    "mustExclude": ["Ball Lightning", "Hellrider", "Fervor"] } }
```

Expectations describe the **cards that come back**, never the query text, so two different queries that find the right cards both pass.

| Check | Passes when |
| --- | --- |
| `valid` | the translation returned a non-empty query and Scryfall accepted it |
| `results` | at least one card came back (or none, for `"empty": true` cases) |
| `constraints` | every card on the first page (up to 175) meets every constraint |
| `mustInclude` | every listed card is somewhere in the full result |
| `mustExclude` | none of the listed cards is in the full result |

A case **passes** only when all of its checks pass. Its **score** is the average of its checks, with partial credit (2 of 3 must-include cards found = 0.67), so progress shows up before a case fully passes. The pass count is the headline number; the score is generous, because a query that is merely valid and returns something already earns part of it.

Constraints: `colorIdentityWithin`, `colorsInclude`, `colorsExactly`, `mvLt`, `mvLte`, `mvEq`, `powerGte`, `typeIncludes`, `typeExcludes`, `keywordsAll`, `legal`, `banned`, `layoutIn`, `nameIncludes`, `maxResults`. They are defined in `brokenConstraints()` in `run.ts`.

## Adding a case

1. Add it to `cases.json` with a new `id`.
2. Run `npm run eval -- --check-cases`. It confirms every card name exists and that each must-include card meets the case's own constraints.
3. Run `npm run eval -- --only <id>`.

## Files

- `cases.json`: the phrases and expectations.
- `run.ts`: the scorer.
- `baseline.json`: the committed reference run. Each run prints how it compares and which cases changed.
- `results/`: one file per run (not committed).
- `.cache/`: saved Scryfall responses (not committed). Delete it or use `--no-cache` after a new set releases.

## Good to know

- **Scryfall limits.** Search allows 2 requests per second and a 429 means a 30 second lockout, so requests are spaced 600 ms apart, cached on disk, and the run stops on the first 429.
- **The model is not deterministic.** The same phrase can translate differently between runs, so a case near the edge can flip. Treat a change of 1 or 2 cases as noise, and rerun before drawing conclusions.
- **Search behavior mirrors `/api/cards`** (parentheses around the query, exact-name fallback) but asks Scryfall for unique cards sorted by name, not every printing. The eval measures translation, not the app's result ordering.
