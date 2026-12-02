# IdeaForge

AI capstone-project advisor: enter your interests, skills, difficulty and available weeks; get
ranked project ideas with an **explainable fit** (matched interests/skills named, not just a score),
a week-by-week roadmap, a research dossier, a downloadable starter doc pack, and a mentor chat
grounded in the saved idea.

The product never shows a dead demo: if every LLM provider fails, a deterministic template engine
answers and the response is marked `source: "fallback"`.

## Stack

The frontend is the **Atelier** workspace: a four-band brief (project description, languages,
full-stack layers, tools), an NVIDIA engine deck with a saved key vault and generation controls, a
streamed generation view (three labelled idea slots + live thinking + phase rail), three distinct
idea genres, a placemarked project deep dive, and a five-request document dispatch that shows exactly
what context every request carries.


- **Client** — React 19 + Vite 6 (`src/`), single page, no router
- **Server** — Express 4 (`server/index.mjs`), also deployed as a Vercel function
- **Logic** — `lib/` (prompt building, JSON sanitising/ranking, LLM provider pool, fallback engine)
- **Persistence** — Supabase (`ideas`, `messages`, `generations`); optional, degrades cleanly
- **Tests** — zero-dependency logic checks + Playwright browser suite

## Requirements

- Node **>= 22.18** (the server imports `.ts` modules directly via Node's built-in type stripping)
- npm >= 10

## Run

```bash
npm ci            # install
npm run dev       # Express on :4000 + Vite on :5173 (proxies /api)
npm run build     # client build into dist/
npm start         # serve dist/ + API from Express on :4000
```

## Verify

```bash
npm run check          # 29 assertions: JSON extraction, sanitising, ranking, fallback
npm run test:frontend  # Playwright, 28 checks — needs `npm run dev` running
```

## Configuration

Copy `.env.example` → `.env.local` (gitignored) and fill what you need. Everything is optional:
with no keys the app runs on fallback templates, with no Supabase keys it runs stateless
(save/mentor disabled).

| Variable | Purpose |
|---|---|
| `NVIDIA_API_KEY` / `NVIDIA_MODEL` | **The only LLM provider.** Managed fallback key; default model `nvidia/nemotron-3-ultra-550b-a55b` |
| `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` | Save + mentor chat persistence |

NVIDIA is the only provider: no Gemini, Groq, Zen or other model is ever used. A visitor can save
their own NVIDIA key in the Atelier (masked field, explicit **Save**, stored in this browser's
`localStorage`, sent only with their own generation/research requests). Without a saved key the
server's managed key is used; if NVIDIA is unreachable the deterministic template engine answers and
the UI labels the fallback honestly.

## API

| Route | Purpose |
|---|---|
| `GET /api/health` | `{ ok, version, llm_configured, provider_policy, db_configured, nvidia_default_model, nvidia_key_present }` |
| `GET /api/models` | NVIDIA model catalogue + default model |
| `POST /api/nvidia/verify` | validate a visitor NVIDIA key (real probe; never stored/logged) |
| `POST /api/generate` | description/interests/languages/layers/difficulty/weeks + engine settings → ranked ideas (+ `engine` receipt) |
| `POST /api/generate/stream` | same body, SSE: phases, reasoning, content, three idea slots, final `done` payload; cancel by aborting the request |
| `POST /api/ideas` · `GET /api/ideas?session_id=` | save / list ideas |
| `POST /api/mentor` | intent-classified answer grounded in a saved idea |
| `POST /api/research` | market/gap/validation dossier for an idea |
| `GET /api/project-files/plan` | ordered five-document request plan (server truth for the UI queue) |
| `POST /api/project-files/:doc` | generate ONE document (`prd`/`architecture`/`brain`/`plan`/`plan-day`) with the full project context + already-generated sibling documents |
| `POST /api/project-files` | legacy single-request pack (all five, kept for compatibility) |

## Design docs

`docs/` — PRD, architecture, research, sprint plan, pitch.
`docs/update 2-o plan/` — the 2.0 plan the current build follows.
`tasks/` — completed / incomplete task register.

## Known limitations

No auth, no rate limiting, no cross-request duplicate detection; ranking weights are reasoned,
not tuned; the mentor chat requires Supabase to be configured.
