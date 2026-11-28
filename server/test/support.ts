import type { FastifyInstance } from "fastify"
import { buildApp, type Deps } from "../src/app.ts"
import type { Clock } from "../src/clock.ts"
import { createDb, type Db } from "../src/db.ts"
import { loadEnv } from "../src/env.ts"
import { MemoryMailer } from "../src/mail/mailer.ts"

/** A clock the test moves by hand. */
export class FakeClock implements Clock {
  private time = new Date("2026-11-28T12:00:00Z").getTime()
  now(): Date {
    return new Date(this.time)
  }
  advance(ms: number): void {
    this.time += ms
  }
}

export const db: Db = createDb(process.env.DATABASE_URL!)

/** Empties every table (the migrations' bookkeeping aside). */
export async function resetDb(): Promise<void> {
  const tables = await db.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`
  if (tables.length === 0) return
  await db.$executeRawUnsafe(
    `TRUNCATE ${tables.map((t) => `"${t.tablename}"`).join(", ")} RESTART IDENTITY CASCADE`
  )
}

/** The server with test settings and fakes; `overrides` replace any part. */
export async function testApp(
  overrides: Partial<Deps> = {},
  env: Record<string, string> = {}
): Promise<FastifyInstance & { deps: Deps }> {
  const deps: Deps = {
    env: loadEnv({
      DATABASE_URL: process.env.DATABASE_URL,
      LOG_LEVEL: "silent",
      NODE_ENV: "test",
      ...env
    }),
    db,
    clock: new FakeClock(),
    mailer: new MemoryMailer(),
    ...overrides
  }
  const app = await buildApp(deps)
  return Object.assign(app, { deps })
}
