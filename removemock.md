GOAL: remove ALL mock data from the project and make the frontend use real data from the backend (MongoDB). Work in small steps and STOP after each one. Never print secret values. Do not add libraries without asking.

STEP 1: AUDIT (read-only, change nothing)
Search the whole repo (client/, shared/, server/) and give me a report:
a) Every mock file and folder (for example client/src/mocks/, scholarships.json, seed files, fake data inside components).
b) Every use of VITE_USE_MOCK or any mock/real switch, and every localStorage key used as a fake backend.
c) Every file in client/src/api/ and which functions exist, for each one say: mock or real.
d) Every component or page that imports mock data directly, or that "knows" whether it is mock or real.
e) For each mock-backed feature (scholarship list, scholarship detail, matching, profile, applications and deadlines, auth), say what backend route would be needed to replace it, and whether that route already exists in server/.
f) Anything in shared/ (such as matchEngine) that is real logic and must be KEPT. Mark it KEEP.
Format: a table per section. STOP and wait for my approval.

STEP 2: BACKEND READ ROUTES (scholarships only)
Add to server/ (routes/, controllers/, existing patterns, JSON errors { message }, asyncHandler):
- GET /api/scholarships: reads ONLY from MongoDB. Supports query params: status (default "active"), q (text search on title/provider), studyLevel, country (destinationCountries), fullyFunded, page and limit (default 20, max 50). Returns { items, page, limit, total }.
- GET /api/scholarships/:id: one scholarship; 404 { message } if not found; 400 for an invalid id.
Return every field including sourceUrl, lastVerified, lastFetchedAt and status. Keep null as null (never replace unknown with a default). Add vitest tests for the controllers or routes (mock the model in tests only; no mock data anywhere else). Do not touch auth, profile or applications yet. STOP and show me the routes working against Atlas.

STEP 3: FRONTEND SWITCH TO REAL API
- Replace client/src/api/* so every function calls the real backend with axios and a base URL from VITE_API_URL (provide .env.example for the client). Remove VITE_USE_MOCK entirely.
- Delete client/src/mocks/ and all fake data. Components must only use client/src/api/*.js.
- Scholarship list and detail pages must handle: loading state, error state (show the { message }), and EMPTY state ("No scholarships found yet"), with no placeholder or fake items.
- Show lastVerified/lastFetchedAt on each scholarship and keep the "guide only, check the official site" disclaimer, plus a link to sourceUrl.
- Show unknown values as "Not stated" (never as 0, false or blank).
- Keep matchEngine from shared/ unchanged. Matching is computed in the client from the real scholarship returned by the API and the user's profile.
STOP and show me what changed.

STEP 4 (only after I approve): profile, applications and auth
Do NOT do this now. Propose a plan only: which routes and models are needed to replace the localStorage fake backend (auth with JWT + bcrypt, profile, application tracking), and in which order.

After each step, run `npm test` and tell me the result. Start with STEP 1 now.