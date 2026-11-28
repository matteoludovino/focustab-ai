# Development

The extension (Plasmo, at the repository root) talks to a small server (`server/`: Fastify,
Prisma, PostgreSQL) that holds accounts, Pro subscriptions (Stripe) and the Claude key for page AI.
Types they share live in `shared/api.ts`.

## Running it

```bash
npm ci
npm run db:up                         # PostgreSQL on :5441 and Mailpit on :8027 (Docker)
cp server/.env.example server/.env
npm run dev -w server                 # the server on http://localhost:8060, rebuilt on change
npm run dev                           # the extension, in build/chrome-mv3-dev
```

Load `build/chrome-mv3-dev` in `chrome://extensions` (Developer mode, "Load unpacked").

Without Stripe or Anthropic keys in `server/.env`, the server uses stand-ins: checkout and the
customer portal are pages of the server itself with a button that subscribes or cancels, and page AI
gives canned answers. Sign-in codes arrive in Mailpit, at http://localhost:8027.

To try real Stripe test mode locally, put a sandbox's `STRIPE_SECRET_KEY` and `STRIPE_PRICE_ID` in
`server/.env`, run `stripe listen --forward-to localhost:8060/api/billing/webhook`, and put the
`whsec_…` it prints in `STRIPE_WEBHOOK_SECRET`.

## Checks

| Command                | What                                                                          |
| ---------------------- | ----------------------------------------------------------------------------- |
| `npm run format:check` | Prettier                                                                      |
| `npm run lint`         | ESLint                                                                        |
| `npm run typecheck`    | the extension, the end-to-end tests and the server                            |
| `npm test`             | the extension's unit tests (Vitest)                                           |
| `npm run test:server`  | the server's tests, against PostgreSQL (`npm run db:up` first)                |
| `npm run test:e2e`     | the extension in Chromium against the real server (after `npm run build:e2e`) |

The end-to-end run starts its own server on :8061, with its own database and the stand-ins for
Stripe and the AI, and reads sign-in codes from Mailpit.

## Changing the database

Edit `server/prisma/schema.prisma`, then `npm run db:migrate -w server -- --name <change>`. CI
fails if the schema and the migrations disagree. Applied migrations are never edited: add a new one.

## Conventions

- **Language**: the interface speaks Brazilian Portuguese (the product is for Brazilian users);
  code, comments, docs and commits are in English.
- **State**: shared state lives in `chrome.storage.local` behind `lib/storage.ts`; a change that
  reads before writing goes through `updateStorage` (one lock per key). Views don't message the
  service worker: they write state, and the worker reacts to it.
- **Logic**: what can be a pure function is one (`lib/pomodoro.ts`, `lib/domains.ts`,
  `lib/focus.ts`), with unit tests; hooks apply it to storage.
- **Components and hooks**: one per file; a component's file is named after it (`PascalCase.tsx`);
  hooks start with `use` and return a named object.
- **Imports**: through the `~` alias (the repository root) in the extension.
- **Types**: `strict` everywhere, and no `any` (ESLint refuses it).
- **Commits**: Conventional Commits, one per logical change, each passing every check.
