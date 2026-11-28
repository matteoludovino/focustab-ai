import { buildApp } from "./app.ts"
import { systemClock } from "./clock.ts"
import { createDb } from "./db.ts"
import { loadEnv } from "./env.ts"

const env = loadEnv()
const db = createDb(env.DATABASE_URL)
const app = await buildApp({ env, db, clock: systemClock })

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, async () => {
    await app.close()
    await db.$disconnect()
    process.exit(0)
  })
}

await app.listen({ port: env.PORT, host: env.HOST })
