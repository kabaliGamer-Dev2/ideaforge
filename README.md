# IdeaForge

AI capstone-project advisor: enter your interests, skills, difficulty and available weeks; get
ranked project ideas with an **explainable fit** (matched interests/skills named, not just a score),
a week-by-week roadmap, a research dossier, a downloadable starter doc pack, and a mentor chat
grounded in the saved idea.

The product never shows a dead demo: if every LLM provider fails, a deterministic template engine
answers and the response is marked `source: "fallback"`.

## Stack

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
| `LLM_API_KEY` / `LLM_BASE_URL` / `LLM_MODEL` | Primary OpenAI-compatible provider (Groq default) |
| `GEMINI_API_KEY` / `GEMINI_MODEL` | Google Gemini fallback provider |
| `NVIDIA_API_KEY` / `NVIDIA_MODEL` | NVIDIA NIM provider |
| `ZEN_API_KEY` / `ZEN_BASE_URL` / `ZEN_MODEL` | OpenCode Zen provider |
| `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` | Save + mentor chat persistence |

A visitor's own Gemini key can be entered in the UI; it is kept in `sessionStorage` only.

## API

| Route | Purpose |
|---|---|
| `GET /api/health` | `{ ok, version, llm_configured, db_configured }` |
| `POST /api/generate` | interests/skills/difficulty/weeks/count → ranked, sanitised ideas |
| `POST /api/ideas` · `GET /api/ideas?session_id=` | save / list ideas |
| `POST /api/mentor` | intent-classified answer grounded in a saved idea |
| `POST /api/research` | market/gap/validation dossier for an idea |
| `POST /api/project-files` | PRD / BRAIN / ARCHITECTURE / PLAN / PLAN-DAY markdown |

## Design docs

`docs/` — PRD, architecture, research, sprint plan, pitch.
`docs/update 2-o plan/` — the 2.0 plan the current build follows.
`tasks/` — completed / incomplete task register.

## Known limitations

No auth, no rate limiting, no cross-request duplicate detection; ranking weights are reasoned,
not tuned; the mentor chat requires Supabase to be configured.
