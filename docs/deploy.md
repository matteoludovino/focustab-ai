# Deploying

The server runs on **Render** (Docker, free plan) with PostgreSQL on **Neon**; payments are
**Stripe in test mode**; sign-in codes go out through an **SMTP provider**; page AI runs on the
**Anthropic API**. The extension is then built against the server's address.

Secrets go into each provider's dashboard and nowhere else: not in the repository, not in chat.

## 1. Neon

Create a project in **AWS us-east-1** (next to Render's Virginia region) and copy two connection
strings, both ending in `?sslmode=require`: the **pooled** one (host contains `-pooler`) for
`DATABASE_URL`, and the **direct** one for `DIRECT_DATABASE_URL` (migrations need it).

## 2. Stripe (a sandbox for production)

In the Stripe Dashboard, create a **Sandbox** for production, separate from the one used locally
and in CI, so neither receives the other's events. In it:

- **Product catalog**: a product "FocusTab AI Pro" with a **recurring monthly price** in BRL. Its
  id (`price_…`) is `STRIPE_PRICE_ID`.
- **Settings > Billing > Customer portal**: save the settings once (the portal needs them); allow
  cancelling.
- **Developers > API keys**: the secret key (`sk_test_…`) is `STRIPE_SECRET_KEY`.

The webhook comes in step 5, once the server has an address.

## 3. Email and Anthropic

- An SMTP provider with a verified sender (Brevo, Resend, Postmark… all have free tiers):
  `SMTP_URL` as `smtps://<user>:<password>@<host>:465`, and `MAIL_FROM` as
  `FocusTab AI <no-reply@your-domain>`.
- A contact address for `CONTACT_EMAIL`: the privacy policy at `/privacy` shows it, and the Web
  Store listing links to that page.
- An Anthropic API key for `ANTHROPIC_API_KEY`. `AI_DAILY_LIMIT` (50) bounds what each Pro account
  can spend per day; set a monthly spend limit in the Anthropic Console too.

## 4. Render

New > **Blueprint** > this repository. `render.yaml` describes the service; fill in its variables
(`PUBLIC_URL` is the service's own address, `https://<name>.onrender.com`; use a placeholder until
Render shows it, then update it). The server refuses to start in production without SMTP, Stripe
(key, price, webhook secret) and Anthropic settings, and refuses live Stripe keys. Each start
applies pending migrations.

`https://<name>.onrender.com/health` answers `{"ok":true}` when it's up.

## 5. Stripe webhook

Developers > Webhooks > Add endpoint, in the production sandbox:

- URL: `https://<name>.onrender.com/api/billing/webhook`;
- API version: `2026-10-28.endive` (the one the server pins);
- events: `checkout.session.completed`, `customer.subscription.created`,
  `customer.subscription.updated`, `customer.subscription.deleted`.

Copy its signing secret into Render's `STRIPE_WEBHOOK_SECRET` and redeploy.

## 6. The extension

Set `PLASMO_PUBLIC_API_URL` in `.env.production` to the server's address, then `npm run build` and
`npm run package`: `build/chrome-mv3-prod.zip` is what goes to the Chrome Web Store, and the
manifest's host permission follows the address.

## 7. Checks

- Options page: sign in with the emailed code.
- "Assinar o Pro" opens Stripe Checkout; pay with `4242 4242 4242 4242` (any future date, any
  CVC). The tab lands on "Pro ativado" and the options page shows Pro; Stripe's webhook log shows
  2xx deliveries.
- On a website, the toolbar icon's "Resumir" answers, and the options page counts the use.
- "Gerenciar assinatura" opens Stripe's portal; cancelling there shows "o Pro continua até …".

The free server sleeps after 15 minutes without traffic; the first request then takes 40–60 s.
