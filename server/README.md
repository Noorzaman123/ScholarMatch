# ScholarMatch Backend

Node.js + Express + Mongoose API server for ScholarMatch.

- `routes/` — `/api/health`, `/api/auth`, `/api/scholarships`, `/api/profile`, `/api/applications`, `/api/ai`
- `controllers/` — Request validation (Zod) and MongoDB persistence
- `models/` — `User`, `Scholarship`, `Application`, `AiExplanationCache`
- `middleware/` — JWT auth (`requireAuth`, `requireAdmin`) and error handler
- `services/` — Source adapters (`chevening`, `studyqa`), sync service, LLM wrapper, and extractor
- `scripts/` — `sync.js` (`npm run sync`)
- `utils/` — DB connection, HTML normalization, robots checker, env loader
