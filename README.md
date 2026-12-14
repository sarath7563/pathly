# PATHLY

PATHLY is a responsive learning workspace for turning a career goal into a personalized roadmap, guided course, and trackable study routine. The application includes a React/TypeScript client and an Express/TypeScript API backed by MongoDB.

The interface supports public landing and sign-in states, learner onboarding, adaptive roadmap creation, course lessons and a tutor, assessments, schedule planning, a focus timer, progress and profile views, notifications, and settings. Learner records are scoped to the authenticated account. AI and OAuth features are real integrations, not simulated responses: configure their credentials to enable them.

## Requirements

- Node.js 20 or newer (tested with Node 22)
- npm 10 or newer
- MongoDB 6+ locally or a MongoDB Atlas cluster
- Google OAuth credentials to enable sign-in
- A Gemini API key to enable roadmap, schedule suggestions, and tutor replies

## Local setup

1. Install dependencies at the repository root:

   ```sh
   npm ci
   ```

2. Copy `.env.example` to `.env` and set `MONGODB_URI` and a long random `SESSION_SECRET`. The API loads this root-level `.env` file when run from the workspace scripts; the other values can remain blank while setting up the application.

3. Configure Google OAuth in Google Cloud Console. Add `http://localhost:4000/api/auth/google/callback` as an authorized redirect URI and `http://localhost:5173` as an authorized JavaScript origin. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_CALLBACK_URL` in `.env`.

4. Set `GEMINI_API_KEY` to enable AI-generated content. The optional `GEMINI_MODEL` defaults to `gemini-3.5-flash-lite`. Never expose this key in a `VITE_*` variable or in client code.

5. Start the API and web client:

   ```sh
   npm run dev
   ```

   Open `http://localhost:5173`. Vite proxies `/api` requests to `http://localhost:4000`; the API listens on port 4000 by default.

The API intentionally refuses to start without `MONGODB_URI`. If Google OAuth is not configured, its health endpoint reports the integration as unavailable and sign-in returns an explicit setup error. If Gemini is not configured, AI workflows return a `503` setup error and retain the learner's saved input; they do not fabricate generated content.

## Configuration

| Variable | Required | Purpose |
| --- | --- | --- |
| `NODE_ENV` | No | Set `production` for deployment security settings. |
| `PORT` | No | API listen port; defaults to `4000`. |
| `WEB_ORIGIN` | Yes for browser use | Exact frontend origin allowed by CORS and mutation-origin checks. Local default is `http://localhost:5173`. |
| `MONGODB_URI` | Yes | MongoDB connection string; persistent records and server sessions use this database. |
| `SESSION_SECRET` | Yes in production | Random secret used to sign sessions. Production startup requires at least 32 characters. |
| `GOOGLE_CLIENT_ID` | To enable OAuth | Google OAuth client ID. |
| `GOOGLE_CLIENT_SECRET` | To enable OAuth | Google OAuth client secret. |
| `GOOGLE_CALLBACK_URL` | To enable OAuth | Exact callback URL registered with Google. |
| `GEMINI_API_KEY` | To enable AI | Server-side Gemini API key. |
| `GEMINI_MODEL` | No | Gemini model name; defaults to `gemini-3.5-flash-lite`. |
| `VITE_API_BASE_URL` | For split deployment | API origin, e.g. `https://api.example.com`; leave unset locally to use Vite's `/api` proxy. |

Do not commit `.env` or paste secrets into source code. `.env.example` contains placeholders only.

## Application and data

The API is mounted at `/api`. `GET /api/health` reports database connectivity and whether OAuth and Gemini are configured. Other endpoints require an authenticated session unless they are auth/session endpoints.

Key endpoint groups include:

- `/auth/*`, `/profile`, `/settings`
- `/roadmaps/*`, `/courses/*`, `/chat/*`, `/lessons/*`
- `/tests/*`, `/progress/*`, `/notifications/*`
- `/schedule/*`, `/focus/*`

MongoDB models include users, roadmaps and roadmap versions, courses, conversations, lesson completions, assessments and attempts, schedule items, focus sessions, bookmarks, achievements, and notifications. User-owned reads and mutations verify record ownership. Assessment answer keys are withheld until submission. Lesson completion is idempotent and progress derives from saved completion and attempt records. Focus duration is measured by the server from start/end timestamps and capped at four hours.

Roadmap creator and course tutor conversations are separate histories. Roadmap generation validates structured model output before persistence and creates a linked course. Generated resource links are not treated as verified recommendations; resource URLs must be HTTPS, and unlinked suggestions are shown as such.

Course progress is calculated from the saved topic structure and completion records; opening lessons, generating content, and creating tests do not count as completion. Topic-specific learning material, progress criteria, and resumable test answers are persisted per learner. Legacy short course outlines can be expanded from the saved roadmap interview. Roadmap confirmation schedules available topics around existing sessions; schedule occurrences have a unique course/topic/date key, and duplicate legacy records are linked to a retained occurrence rather than deleted.

## Checks

Run from the root:

```sh
npm run typecheck
npm test
npm run build
npm audit
```

`npm test` runs API domain tests. The browser application and API can be typechecked and built without external credentials; exercising authenticated flows requires MongoDB and Google OAuth, while generated AI content additionally requires Gemini. `GET /api/health` is available for deployment health checks after the database-backed API has started.

## Deployment

Deploy the API and static frontend separately or behind a same-site reverse proxy.

### API (for example, Render)

1. Create a Node web service from this repository, with the repository root as its working directory.
2. Build command: `npm ci && npm run build --workspace api`.
3. Start command: `npm run start --workspace api`.
4. Configure `NODE_ENV=production`, `PORT` (if required by the host), `WEB_ORIGIN`, `MONGODB_URI`, a strong `SESSION_SECRET`, and the OAuth/Gemini values you intend to use.
5. Register the deployed API callback URL (for example `https://api.example.com/api/auth/google/callback`) in Google Cloud Console.
6. Configure the service's health check path as `/api/health`.

### Web client (for example, Vercel)

1. Build from the repository root with `npm ci && npm run build --workspace web` or `npm ci && npm run build`.
2. Publish `web/dist` as the static output directory.
3. Set `VITE_API_BASE_URL` to the API origin at build time (for example `https://api.example.com`) unless a reverse proxy serves both under one origin.
4. Set the API's `WEB_ORIGIN` to the exact deployed web origin, with no trailing slash.

In production the API uses secure `SameSite=None` session cookies for split origins. Prefer frontend and API hostnames under the same registrable domain (for example `app.example.com` and `api.example.com`); browsers may block cookies when the services are on unrelated provider domains. If hosting does not preserve cross-origin cookies, use a same-site custom domain and/or reverse proxy `/api` through the frontend origin. OAuth callback and browser origin values must exactly match their configured URLs.

## Security and integration boundaries

- OAuth uses Google identity-token verification and a session-stored, timing-safe checked state value. Only verified email identities are accepted.
- Sessions are server-side in MongoDB, HTTP-only, and have a 14-day lifetime. Production cookies are secure.
- Helmet, a request body limit, rate limiting, exact credentialed CORS, mutation-origin checks, schema validation, and per-user record ownership checks are enabled.
- AI calls and credentials remain on the API. Structured AI output is validated before use.
- OAuth, MongoDB, and Gemini are external setup requirements. The repository does not include credentials, seed accounts, or a fake sign-in/AI fallback.

## Known limitations

- No live end-to-end authenticated browser test was possible without a configured MongoDB instance, OAuth client, and Gemini key. Integration health is surfaced rather than implied.
- Suggested schedule entries remain proposals until confirmed by the learner. Schedule overlap is checked before creating or moving an item.
- Cross-provider browser cookie policies vary; production deployments should use same-site custom domains as described above.
