# PromptBank

PromptBank is a React and TypeScript prompt library. Vite bundles the browser app. Express provides routes for prompts, collections and favorites in `server.ts`.

## Development

Use Node 22.18+ (22.x) or Node 24. Run `npm ci`, then `npm run dev`. The development server listens on port 3000. Check the health endpoint before testing data operations:

```sh
curl http://localhost:3000/api/health
```

The response includes `status` and `db`. A successful HTTP response with `db: "disconnected"` means the server is up but MongoDB is not connected; it does not establish that prompts, collections or favorites can be saved. While disconnected, database-backed API requests return HTTP 503 instead of waiting for MongoDB. Configure `MONGODB_URI` in your untracked `.env` file and review `firebase-applet-config.json` before using sign-in. Use isolated test data during development.

### AI configuration

The current Gemini integration runs in the browser. Do not supply a production or unrestricted API key to a Vite build. Treat browser-delivered configuration as visible to clients; keep AI credentials on a server-side endpoint before enabling AI features in a public production deployment. Leave `GEMINI_API_KEY` unset for builds that do not need AI requests.

## Verification and deployment

Run `npm test` to verify the database readiness guard, `npm run lint` for TypeScript checks and `npm run build` for the production bundle. Use `npm run preview` for a static preview of `dist`. A static host alone cannot serve Express routes. For an integrated deployment set NODE_ENV to production and run `npm start` with the dependencies installed. The start command uses native Node TypeScript support.

CI verifies bundling, the database guard, and the production start command without a database. Authentication, database persistence and AI requests need separate integration tests with isolated data.
