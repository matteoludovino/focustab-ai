import type { FastifyInstance } from "fastify"
import { buildApp, type Deps } from "../src/app.ts"
import type { Clock } from "../src/clock.ts"
import { createDb, type Db } from "../src/db.ts"
import { loadEnv } from "../src/env.ts"
import { newId, newToken, sha256 } from "../src/ids.ts"
import { FakePageAI } from "../src/ai/page-ai.ts"
import { FakeBilling } from "../src/billing/fake-gateway.ts"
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
  const parsedEnv = loadEnv({
    DATABASE_URL: process.env.DATABASE_URL,
    LOG_LEVEL: "silent",
    NODE_ENV: "test",
    PAYMENTS_ENV: "test",
    ...env
  })
  const clock = overrides.clock ?? new FakeClock()
  const deps: Deps = {
    env: overrides.env ?? parsedEnv,
    db: overrides.db ?? db,
    clock,
    mailer: overrides.mailer ?? new MemoryMailer(),
    billing: overrides.billing ?? new FakeBilling(parsedEnv.PUBLIC_URL, clock),
    ai: overrides.ai ?? new FakePageAI()
  }
  const app = await buildApp(deps)
  return Object.assign(app, { deps })
}

/** A signed-in user, made directly in the database: their id and the request headers to use. */
export async function signedIn(
  email = "ana@example.com"
): Promise<{ userId: string; headers: { authorization: string } }> {
  const userId = newId()
  const token = newToken()
  const now = new Date("2026-11-28T12:00:00Z")
  await db.user.create({ data: { id: userId, email, createdAt: now } })
  await db.session.create({
    data: {
      id: newId(),
      tokenHash: sha256(token),
      userId,
      createdAt: now,
      lastUsedAt: now,
      expiresAt: new Date("2099-01-01T00:00:00Z")
    }
  })
  return { userId, headers: { authorization: `Bearer ${token}` } }
}
