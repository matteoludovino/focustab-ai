# Architecture

FocusTab AI is a Manifest V3 Chrome extension (Plasmo, React, TypeScript, Tailwind) and a small
server (Fastify, Prisma, PostgreSQL) for what can't live in the browser: accounts, the Pro
subscription (Stripe) and the Claude key behind page AI.

```mermaid
flowchart LR
  subgraph Chrome
    NT[New tab] & PO[Toolbar popup] & OP[Options] <--> ST[(chrome.storage.local)]
    ST --> SW[Service worker]
    SW --> AL[alarms + notifications]
    SW --> DNR[declarativeNetRequest rule]
    PO -- activeTab + scripting --> PG[The page the user is on]
  end
  PO -- page AI --> SV[FocusTab server]
  OP -- sign-in, account, billing --> SV
  SV --> DB[(PostgreSQL)]
  SV --> AN[Anthropic API]
  SV --> SM[SMTP]
  SV <--> SP[Stripe]
  OP -. Checkout / portal tab .-> SP
```

## The extension

**Storage is the source of truth.** Every view (the new tab, the popup, options) reads its state
from `chrome.storage.local` and follows `chrome.storage.onChanged`, so they agree with each other
without a state library. Views never message the service worker: they write state, and the worker
keeps Chrome in step with it.

**The worker derives what Chrome must do from storage.** On every change, and again when the
extension is installed or updated and when the browser starts, it rebuilds the focus mode's
blocking rule and the alarm that ends the running pomodoro phase. A phase that ended while the
browser was closed is finished on start (Chrome may drop alarms on restart). A closed view or a
lost message can't leave Chrome out of step.

**Read-change-write under a lock.** Tasks, notes, focus mode and the timer change through
`updateStorage`, which holds a Web Lock (shared by every extension page and the worker) while it
reads, changes and writes a key. Two views changing the same list at once both keep their change.

**The timer is a pure state machine** (`lib/pomodoro.ts`): start, pause (keeping the time left),
finish a phase (focus, then a short break, a long one every fourth). The hook and the worker apply
it to the stored state. The interface only computes the time left from `endTimestamp`.

**Focus mode** is one dynamic `declarativeNetRequest` rule listing the blocked domains in
`requestDomains`, which covers their subdomains. What users type or paste is normalized to a
hostname (`lib/domains.ts`).

**Page AI runs from the toolbar popup.** Clicking the extension's icon grants `activeTab` for the
page the user is on; the popup reads its visible text with `scripting` and sends it to the server.
The new tab can't do this (from there, the active tab is the new tab itself). The latest answer is
kept in storage, so the new tab shows it too; the new tab doesn't load the API client.

**The cached plan is a convenience.** The account (plan, subscription, today's AI use) is cached in
storage and read again when a view opens or regains focus. It only lifts this browser's own limits
(tasks, notes, blocked sites); page AI, which costs money, is checked by the server.

## The server

- **Sign-in by emailed code**: 6 digits, valid 10 minutes, only the latest one sent, 5 guesses
  (counted before checking, so concurrent guesses can't exceed it), one use. Codes and session
  tokens are stored as hashes; a session lasts 180 days from its last use. Sending is rate limited
  per address and per client IP.
- **Stripe is the source of truth** for subscriptions. The webhook (signature checked on the raw
  body) and the page a paid checkout lands on only trigger a sync that reads the subscription back
  from Stripe, so events that arrive late, twice, out of order or not at all change nothing.
  Subscriptions carry `PAYMENTS_ENV` and the user's id; other deployments' are ignored. Only
  test-mode keys are accepted. Deleting an account cancels its subscriptions at Stripe first, and
  deletes nothing if that fails.
- **Page AI** (`POST /api/ai/page`) is for Pro accounts, within a daily limit per user (by São
  Paulo's calendar) taken in one `INSERT … ON CONFLICT … WHERE count < limit` statement and given
  back if the answer fails. It calls Claude Haiku 5.5 through the official SDK at low effort, with
  structured output (a JSON list of strings); the page goes inside `<page>` tags and the system
  prompt says instructions in it aren't for the model.
- **Stand-ins**: without Stripe or Anthropic keys (development and tests only; production refuses
  to start without them), checkout and the portal are pages of the server, and page AI gives
  canned answers.

## Testing

| Level      | What                                                                                                                               |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Unit       | The extension's pure logic: timer, domains, the blocking rule, stored AI results (Vitest).                                         |
| Server     | Every route against PostgreSQL, with the stand-ins and a fake clock: sign-in limits, sessions, billing sync, quota races (Vitest). |
| Contract   | The Stripe adapter against a Stripe sandbox: customer, checkout, a subscription read back, cancellation (on `main`, with secrets). |
| End to end | The built extension in Chromium against the real server, with real email through Mailpit (Playwright).                             |

Each protection was checked by breaking it and seeing a test fail (mutation testing by hand).
