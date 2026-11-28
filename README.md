# FocusTab AI

A Chrome extension that turns the new tab into a focus dashboard (a pomodoro timer, tasks, notes
and a site blocker) and, on Pro, summarizes the page you are reading or turns it into a checklist
with Claude. Pro is a Stripe subscription; a small server holds the accounts, the subscriptions and
the AI key.

![The new tab, focus mode blocking a site, and the toolbar popup summarizing an article and turning
it into tasks](docs/demo.gif)

<sub>Recorded with `npm run store:assets` against the local server. The recording has no Anthropic
key, so the AI's answers in it are scripted; with a key, Claude writes them.</sub>

The interface is in Brazilian Portuguese, for Brazilian users.

## Features

- **Pomodoro** with notifications at the end of each phase. Pausing keeps the time left, and a
  phase that ends while the browser is closed is finished when it opens.
- **Tasks and notes**, in the new tab and in the toolbar popup.
- **Focus mode** blocks the sites on a list (and their subdomains) through a Chrome rule; paste a
  URL and its domain is taken.
- **Page AI (Pro)**: on any page, the toolbar icon summarizes it in a few points or turns it into a
  checklist whose items become tasks in one click.
- **Accounts without passwords**: a 6-digit code by email. Pro through Stripe Checkout, managed and
  cancelled in Stripe's portal. Deleting the account cancels the subscription first.

|               | Free  | Pro              |
| ------------- | ----- | ---------------- |
| Tasks, notes  | 10, 3 | unlimited        |
| Blocked sites | 6     | unlimited        |
| Page AI       | no    | 50 answers a day |

## How it works

```mermaid
flowchart LR
  V[New tab · popup · options] <--> S[(chrome.storage)] --> W[Service worker] --> C[Alarms · notifications · blocking rule]
  V -- sign-in · billing · page AI --> API[Server] --> DB[(PostgreSQL)] & A[Claude] & ST[Stripe] & M[SMTP]
```

- The views only write state to storage; the service worker derives the alarm and the blocking rule
  from it, on every change and when the browser starts. Read-change-write runs under a Web Lock
  shared by every extension page, so two views never overwrite each other.
- Page AI reads the page from the toolbar popup, where clicking the icon grants `activeTab`, and
  sends it to the server, which checks Pro and a daily limit before calling Claude Haiku 5.5 with
  structured output and a guard against instructions hidden in the page.
- Stripe is the source of truth: webhooks and the checkout's landing page only trigger a sync that
  reads the subscription back, so late, repeated or missing events change nothing.

More in [docs/architecture.md](docs/architecture.md).

## Stack

**Extension**: Manifest V3, Plasmo, React 18, TypeScript, Tailwind CSS.
**Server**: Node 22, Fastify 5, Prisma 7 with PostgreSQL, Zod, the Anthropic and Stripe SDKs,
Nodemailer.
**Tests**: Vitest, Playwright (the built extension in Chromium against the real server), GitHub
Actions.

## Running it

```bash
npm ci
npm run db:up                         # PostgreSQL and Mailpit (Docker)
cp server/.env.example server/.env
npm run dev -w server                 # http://localhost:8060
npm run dev                           # then load build/chrome-mv3-dev in chrome://extensions
```

Without Stripe or Anthropic keys the server uses stand-ins (a simulated checkout, canned AI
answers), and sign-in codes arrive in Mailpit at http://localhost:8027. Details, checks and
conventions: [docs/development.md](docs/development.md).

## Tests

```bash
npm run lint && npm run typecheck
npm test                    # extension unit tests
npm run test:server         # server, against PostgreSQL
npm run build:e2e && npm run test:e2e   # end to end, with its own server, database and Mailpit
```

CI runs all of it on every push, in three jobs: checks and the packaged extension, the server (with
a migration drift check), and the end-to-end suite. A contract test against a Stripe sandbox runs
on `main` when its secrets are set.

## Docs

- [Architecture](docs/architecture.md): how the extension and the server fit, and why.
- [Development](docs/development.md): running, checking, changing the database, conventions.
- [Deploying](docs/deploy.md): Neon, Stripe, SMTP, Anthropic, Render, and the extension build.
- [Store listing](docs/store-listing.md): the Chrome Web Store listing, permissions and privacy
  practices.
- [Product](docs/product.md): plans, monetization, roadmap.

The privacy policy is served by the server at `/privacy`.
