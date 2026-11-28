# Product

## Plans

| Free (acquisition)                | Pro (monthly subscription)                   |
| --------------------------------- | -------------------------------------------- |
| Pomodoro with notifications       | Everything in Free                           |
| Up to 10 tasks and 3 notes        | Unlimited tasks and notes                    |
| Focus mode blocking up to 6 sites | Unlimited blocked sites                      |
| Light, dark and system themes     | Page AI: summaries and checklists (50 a day) |

The upgrade prompt appears where the limit is felt (adding an 11th task, a 7th blocked site, using
page AI on the free plan), inside the flow rather than as an interruption.

## Monetization (built)

1. The extension is free on the Chrome Web Store.
2. Signing in uses an emailed code; the first sign-in creates the account.
3. "Assinar o Pro" opens Stripe Checkout (a monthly price set in Stripe); Stripe's customer portal
   handles card changes and cancellation.
4. The server reads every subscription change back from Stripe and decides the plan; the extension
   caches it.
5. Page AI runs on the server's Anthropic key: users bring no key, and the daily limit bounds what
   one account can cost.

Pricing to validate first: one monthly Pro plan (R$ 19,90 suggested), an annual one with a discount
later. One tier at launch, to measure conversion before segmenting.

## Roadmap

- **Phase 0, local MVP**: pomodoro, tasks, notes, focus mode, themes. _Done._
- **Phase 1, accounts and billing**: email sign-in, Stripe subscriptions, page AI behind a server.
  _Done._
- **Phase 2, sync**: tasks, notes and settings across devices through the server
  (`chrome.storage.sync` caps at about 100 KB), last-write-wins per item.
- **Phase 3, insights and retention**: focus statistics (a weekly view), scheduled focus mode,
  blocking during calendar events (Google Calendar).
- **Phase 4, more browsers**: Edge and Firefox (Plasmo builds them; the manifest needs
  adjustments).

## Publishing

See [store-listing.md](store-listing.md): the listing, the permission justifications, the privacy
practices and the checklist before submitting.

## Organic growth

- **Store search**: put the words people search for ("nova aba produtividade", "pomodoro chrome",
  "bloqueador de sites") at the start of the title and description; the store weighs the start.
- **Communities at launch**: Product Hunt, r/productivity, r/chrome_extensions, student and
  developer groups.
- **Short videos** of the "summarize the page, turn it into a checklist, turn that into tasks"
  flow: the most distinctive feature, and the easiest to show.
- **Streaks**: after a run of focus days, offer to share the result (optional, never intrusive).
- **Creators** in productivity and study niches: free Pro in exchange for an honest review.
- **A public changelog**, so the product visibly keeps improving.
