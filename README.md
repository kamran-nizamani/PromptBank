# PromptBank

PromptBank is a React and TypeScript prompt library. Vite bundles the browser app. Express provides routes for prompts, collections and favorites in `server.ts`.

## Development

Use Node 22.18+ (22.x) or Node 24. Run `npm ci`, then `npm run dev`. The development server listens on port 3000. Check the health endpoint before testing data operations:

```sh
curl http://localhost:3000/api/health
```

The response includes `status` and `db`. A successful HTTP response with `db: "disconnected"` means the server is up but MongoDB is not connected; it does not establish that prompts, collections or favorites can be saved. While disconnected, database-backed API requests return HTTP 503 instead of waiting for MongoDB. Configure `MONGODB_URI` in your untracked `.env` file and review `firebase-applet-config.json` before using sign-in. Use isolated test data during development.

### Private vault authorization

The MongoDB prompt, collection and favorite routes require a Firebase ID token when the database is connected. The browser obtains the signed-in user's renewable token and sends it in the Authorization header. The backend verifies it with [Firebase Admin](https://firebase.google.com/docs/auth/admin/verify-id-tokens) against the project ID in the existing Firebase app configuration. User IDs in query parameters or request bodies cannot select another account. The backend scopes updates and deletes to the verified owner, allows only expected mutable fields, checks collection ownership, and filters favorites to owned or public MongoDB prompts. An unsigned/emulator token is not accepted. Keep the frontend and backend project ID aligned; never embed service-account credentials in client code. The database health endpoint stays public and database routes still return 503 while disconnected.

Private vault access control is not application-layer encryption. This change does not migrate or synchronize existing Firestore public discovery data, validate live Firebase credentials or real MongoDB access, guarantee token revocation checks (the default SDK verification does not check revocation), or make favorite toggling/cleanup atomic. Before deploying, test with isolated Firebase and MongoDB accounts (two ordinary users, public/private visibility, sign-out, expired tokens and deletion); do not use actual user records.

### AI configuration

The current Gemini integration runs in the browser. Do not supply a production or unrestricted API key to a Vite build. Treat browser-delivered configuration as visible to clients; keep AI credentials on a server-side endpoint before enabling AI features in a public production deployment. Leave `GEMINI_API_KEY` unset for builds that do not need AI requests.

## Verification and deployment

Run `npm test` to verify the database readiness guard and vault authorization routing with synthetic identity and model stubs, `npm run lint` for TypeScript checks and `npm run build` for the production bundle. Use `npm run preview` for a static preview of `dist`. A static host alone cannot serve Express routes. For an integrated deployment set NODE_ENV to production and run `npm start` with the dependencies installed. The start command uses native Node TypeScript support.

CI verifies bundling, database readiness and synthetic vault authorization tests, and the production start command without a database. Actual Firebase sign-in/token verification with real signed tokens, database persistence and AI requests need separate integration tests with isolated data.
