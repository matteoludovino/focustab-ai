import { ClaudePageAI, FakePageAI } from "./ai/page-ai.ts"
import { buildApp } from "./app.ts"
import { FakeBilling } from "./billing/fake-gateway.ts"
import { StripeGateway } from "./billing/stripe-gateway.ts"
import { systemClock } from "./clock.ts"
import { createDb } from "./db.ts"
import { loadEnv } from "./env.ts"
import { smtpMailer, type Mailer } from "./mail/mailer.ts"

const env = loadEnv()
const db = createDb(env.DATABASE_URL)
// Without SMTP (development only), emails go to the log: the sign-in code is printed there.
const mailer: Mailer = env.SMTP_URL
  ? smtpMailer(env.SMTP_URL, env.MAIL_FROM)
  : {
      send: async (email) =>
        console.info(`[email to ${email.to}] ${email.subject}\n${email.text}`)
    }
// Without a Stripe key (development only), checkout is a simulated page of this server.
const billing =
  env.STRIPE_SECRET_KEY && env.STRIPE_PRICE_ID
    ? new StripeGateway(
        env.STRIPE_SECRET_KEY,
        env.STRIPE_PRICE_ID,
        env.STRIPE_WEBHOOK_SECRET
      )
    : new FakeBilling(env.PUBLIC_URL, systemClock)
// Without an Anthropic key (development only), page AI gives canned answers.
const ai = env.ANTHROPIC_API_KEY
  ? new ClaudePageAI(env.ANTHROPIC_API_KEY)
  : new FakePageAI()
const app = await buildApp({ env, db, clock: systemClock, mailer, billing, ai })

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, async () => {
    await app.close()
    await db.$disconnect()
    process.exit(0)
  })
}

await app.listen({ port: env.PORT, host: env.HOST })
