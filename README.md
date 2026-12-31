# PromptBank

PromptBank is a React and TypeScript prompt library. Vite bundles the browser app. Express provides routes for prompts, collections and favorites in `server.ts`.

## Development

Use Node 22.18+ (22.x) or Node 24. Run `npm ci`, then `npm run dev`. The development server listens on port 3000. Check the health endpoint before testing data operations:

```sh
curl http://localhost:3000/api/health
```

The response includes `status` and `db`. A successful HTTP response with `db: "disconnected"` means the server is up but MongoDB is not connected; it does not establish that prompts, collections or favorites can be saved. While disconnected, database-backed API requests return HTTP 503 instead of waiting for MongoDB. Configure `MONGODB_URI` in your untracked `.env` file and review `firebase-applet-config.json` before using sign-in. Use isolated test data during development.

Express API responses use `Cache-Control: no-store`, including health, authentication and readiness failures. Unknown `/api` routes return JSON 404 rather than the SPA HTML; invalid JSON, over-limit bodies and unsupported encodings return generic JSON 400/413/415 errors without echoing the request or exception details. The browser page fallback remains separate.

### AI configuration

Gemini operations run through the Express server and require a verified Firebase ID token. AI is disabled by default; only after isolated integration verification, configure `PROMPTBANK_ENABLE_AI=true` and `GEMINI_API_KEY` on the server at runtime. Do not put a provider key in browser configuration or Git. If a real key was previously embedded in a deployed browser bundle, replace and revoke it. The server allows only generate, analyze and refine, with fixed model and input/output bounds, a 30-second SDK timeout, no automatic retries, ten attempts per user per UTC day, 100 total attempts per UTC day and two concurrent calls. These quotas are in-memory and reset on restart; they are not distributed billing controls. Before enabling on a public deployment, establish durable quotas/provider budget controls and test with two isolated accounts. Only explicit user AI actions submit prompt text to Gemini; do not enter secrets or sensitive information. Static preview does not provide AI endpoints.

## Verification and deployment

Run `npm test` to verify the database readiness guard and authenticated API ownership checks, `npm run lint` for TypeScript checks and `npm run build` for the production bundle. Use `npm run preview` for a static preview of `dist`. A static host alone cannot serve Express routes. For an integrated deployment set NODE_ENV to production and run `npm start` with the dependencies installed. The start command uses native Node TypeScript support.

CI verifies bundling without the synthetic Gemini key, the database guard, AI route authorization and limits using a mocked provider, and the production start command without a database. Mocked-token and model-boundary tests verify API authorization. An additional entrypoint regression starts the actual production server on port 3000 with a simulated connected MongoDB model boundary and the unchanged Firebase Admin verifier; it checks all eight vault routes reject missing and malformed tokens before any model call, and covers unknown API paths, parser errors, and no-store response headers. Stop other development servers before running the suite. This regression does not connect to MongoDB or obtain real signed tokens; live Firebase authentication, MongoDB persistence and AI requests still need separate integration tests with isolated data.


## Backend authentication

The Express MongoDB routes for prompts, collections and favorites require a
Firebase ID token in an `Authorization: Bearer <token>` header. The browser
obtains it from its current Firebase session. The backend verifies it using
Firebase Admin against the project ID in `firebase-applet-config.json`, and
queries documents using only the verified UID. Existing rows must use UIDs
from that same Firebase project. The backend keeps AI credentials separate
from this authentication flow.

The server pins Firebase Admin and its two compatible Realtime Database
transitives within the declared dependency ranges to retain Node 22 and 24 support.
Recheck these pins when updating Firebase Admin.

For a real deployment configure Firebase Admin Application Default Credentials
on the server (see [Firebase Admin setup](https://firebase.google.com/docs/admin/setup)).
Keep service-account files and credentials out of Git and the browser bundle.
Use HTTPS. Token signature, audience and expiry are verified; this does not
perform a separate per-request revocation check. The production server rejects
Auth emulator configuration. Do not expose the old unauthenticated backend
with a connected MongoDB. Review and verify with two isolated accounts before
deploying.

The existing Firestore public prompt catalog is a separate data store; this
change does not migrate or synchronize Firestore and MongoDB records, or assert
that hosted Firestore rules are correct.

The authenticated client checks the same Firebase user object before dispatch,
after response headers, and after reading the JSON body. A delayed vault or AI
response is discarded if the active session changes while the request is in
flight, including a replacement user object with the same UID. Offline tests
use synthetic user objects and real streamed Response bodies with controlled
fetch timing. This is a client response boundary, not a guarantee that an
already-dispatched mutation was cancelled or rolled back. Check the active
account and current server state before repeating a write. The auth observer publishes session changes before optional profile reads,
ignores obsolete profile continuations, and resets the protected dashboard on
a distinct session (including same-UID replacement). Offline observer tests
and an isolated Chromium regression using the actual React UI verify this
boundary. The browser fixture replaces Firebase SDK modules and intercepts
all vault responses; it is not a live Firebase/MongoDB integration or a
guarantee that an already-dispatched profile write was cancelled.

To rerun the optional local browser regression, make Playwright and its
Chromium browser available in your development environment and run
`node tests/auth-session-browser.mjs` (set `PROMPTBANK_CHROME` to an existing
Chromium binary if needed). CI runs the offline Node observer tests; live
Firebase session behavior and isolated two-account integration remain required
before production.
