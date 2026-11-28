import { buildApp } from "./app.ts"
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
const app = await buildApp({ env, db, clock: systemClock, mailer })

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, async () => {
    await app.close()
    await db.$disconnect()
    process.exit(0)
  })
}

await app.listen({ port: env.PORT, host: env.HOST })
