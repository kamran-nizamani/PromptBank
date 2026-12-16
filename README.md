# PromptBank

PromptBank is a React and TypeScript prompt library. Vite bundles the browser app. Express provides routes for prompts, collections and favorites in `server.ts`.

## Development

Use Node 22 or 24. Run `npm ci`, then `npm run dev`. The development server listens on port 3000. Check `GET /api/health` before testing data operations. Configure `MONGODB_URI` privately for MongoDB and review Firebase client configuration before using sign-in. Keep service credentials out of browser builds.

## Verification and deployment

Run `npm run lint` for TypeScript checks and `npm run build` for the production bundle. Use `npm run preview` for a static preview of `dist`. A static host alone cannot serve Express routes. For an integrated deployment set NODE_ENV to production and run `npx tsx server.ts` with the dependencies installed.

CI verifies bundling. Authentication, database persistence and AI requests need separate integration tests with isolated data.
