import type { FastifyInstance } from "fastify"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { MAX_PAGE_CHARS } from "../../shared/api.ts"
import { AIError, type PageAI } from "../src/ai/page-ai.ts"
import type { Deps } from "../src/app.ts"
import { db, FakeClock, resetDb, signedIn, testApp } from "./support.ts"

let app: FastifyInstance & { deps: Deps }
let clock: FakeClock
let answer: PageAI["ask"]

beforeEach(async () => {
  await resetDb()
  answer = async () => ["Um ponto", "Outro ponto"]
  app = await testApp(
    { ai: { ask: (task, page) => answer(task, page) } },
    { AI_DAILY_LIMIT: "3" }
  )
  clock = app.deps.clock as FakeClock
})
afterEach(() => app.close())

const PAGE = {
  title: "Artigo",
  url: "https://example.com/a",
  text: "Texto do artigo.",
  cut: false
}

const ask = (headers: object, payload: object = { task: "summary", page: PAGE }) =>
  app.inject({
    method: "POST",
    url: "/api/ai/page",
    headers: headers as Record<string, string>,
    payload
  })

/** A signed-in Pro user (the subscription written as a sync would). */
async function pro(email = "ana@example.com") {
  const user = await signedIn(email)
  const now = clock.now()
  await db.subscription.create({
    data: {
      id: `sub_${user.userId.slice(0, 8)}`,
      userId: user.userId,
      status: "active",
      createdAt: now,
      updatedAt: now
    }
  })
  return user
}

const used = async (headers: object) =>
  (
    await app.inject({ url: "/api/account", headers: headers as Record<string, string> })
  ).json().ai

describe("page AI", () => {
  it("answers a Pro user, and counts the use", async () => {
    const { headers } = await pro()
    const response = await ask(headers)
    expect(response.statusCode, response.body).toBe(200)
    expect(response.json()).toEqual({
      items: ["Um ponto", "Outro ponto"],
      truncated: false
    })
    expect(await used(headers)).toEqual({ usedToday: 1, dailyLimit: 3 })
  })

  it("says when the page was cut", async () => {
    const { headers } = await pro()
    const response = await ask(headers, {
      task: "checklist",
      page: { ...PAGE, cut: true }
    })
    expect(response.json().truncated).toBe(true)
  })

  it("is for Pro only", async () => {
    const { headers } = await signedIn()
    const response = await ask(headers)
    expect(response.statusCode).toBe(402)
    expect(response.json().error.code).toBe("pro_required")
    expect((await ask({})).statusCode).toBe(401)
  })

  it("stops at the daily limit, and starts again the next day in São Paulo", async () => {
    const { headers } = await pro()
    for (let i = 0; i < 3; i++) expect((await ask(headers)).statusCode).toBe(200)
    const over = await ask(headers)
    expect(over.statusCode).toBe(429)
    expect(over.json().error.code).toBe("ai_quota")

    // 12:00 UTC is 09:00 in São Paulo: 14 hours later it's 23:00 there, still the same day.
    clock.advance(14 * 3600_000)
    expect((await ask(headers)).statusCode).toBe(429)
    clock.advance(2 * 3600_000)
    expect((await ask(headers)).statusCode).toBe(200)
  })

  it("keeps each user's limit their own", async () => {
    const ana = await pro("ana@example.com")
    const bia = await pro("bia@example.com")
    for (let i = 0; i < 3; i++) await ask(ana.headers)
    expect((await ask(bia.headers)).statusCode).toBe(200)
  })

  it("doesn't let requests arriving together pass the limit", async () => {
    const { headers } = await pro()
    // Under the per-minute burst limit (10), over the daily one (3).
    const responses = await Promise.all(Array.from({ length: 8 }, () => ask(headers)))
    expect(responses.filter((r) => r.statusCode === 200)).toHaveLength(3)
    expect(responses.filter((r) => r.statusCode === 429)).toHaveLength(5)
  })

  it("gives the use back when the AI fails, and says how it failed", async () => {
    const { headers } = await pro()
    const cases: [AIError["code"], number, string][] = [
      ["refused", 422, "ai_refused"],
      ["overloaded", 503, "ai_unavailable"],
      ["invalid_key", 503, "ai_unavailable"],
      ["failed", 502, "ai_failed"]
    ]
    for (const [kind, status, code] of cases) {
      answer = async () => {
        throw new AIError(kind, "test")
      }
      const response = await ask(headers)
      expect(response.statusCode).toBe(status)
      expect(response.json().error.code).toBe(code)
    }
    expect((await used(headers)).usedToday).toBe(0)
  })

  it("refuses what isn't a page", async () => {
    const { headers } = await pro()
    const bad = [
      { task: "poem", page: PAGE },
      { task: "summary", page: { ...PAGE, text: "   " } },
      { task: "summary", page: { ...PAGE, text: "a".repeat(MAX_PAGE_CHARS + 1) } },
      { task: "summary" }
    ]
    for (const payload of bad) {
      const response = await ask(headers, payload)
      expect(response.statusCode).toBe(400)
      expect(response.json().error.code).toBe("invalid_request")
    }
    expect((await used(headers)).usedToday).toBe(0)
  })
})
