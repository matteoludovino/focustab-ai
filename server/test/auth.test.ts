import type { FastifyInstance } from "fastify"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import type { Deps } from "../src/app.ts"
import type { MemoryMailer } from "../src/mail/mailer.ts"
import { db, FakeClock, resetDb, testApp } from "./support.ts"

let app: FastifyInstance & { deps: Deps }
let mailer: MemoryMailer
let clock: FakeClock

beforeEach(async () => {
  await resetDb()
  app = await testApp()
  mailer = app.deps.mailer as MemoryMailer
  clock = app.deps.clock as FakeClock
})
afterEach(() => app.close())

const post = (url: string, payload: object, headers: Record<string, string> = {}) =>
  app.inject({ method: "POST", url, payload, headers })

/** Asks for a code and returns the one emailed. */
async function codeFor(email: string): Promise<string> {
  const response = await post("/api/auth/code", { email })
  expect(response.statusCode, response.body).toBe(204)
  const code = mailer.sent.at(-1)?.subject.match(/^(\d{6}) /)?.[1]
  expect(code).toBeDefined()
  return code!
}

describe("signing in with an emailed code", () => {
  it("creates the account on the first sign-in and gives a session token", async () => {
    const code = await codeFor("  Ana@Example.com ")
    expect(mailer.sent).toEqual([
      expect.objectContaining({
        to: "ana@example.com",
        text: expect.stringContaining(code)
      })
    ])
    expect(await db.user.count()).toBe(0)

    const signedIn = await post("/api/auth/session", { email: "ana@example.com", code })
    expect(signedIn.statusCode, signedIn.body).toBe(200)
    const { token, account } = signedIn.json()
    expect(account).toEqual({
      email: "ana@example.com",
      plan: "free",
      subscription: null,
      ai: { usedToday: 0, dailyLimit: 50 }
    })
    expect(token).toMatch(/^[\w-]{43}$/)

    const me = await app.inject({
      url: "/api/account",
      headers: { authorization: `Bearer ${token}` }
    })
    expect(me.json()).toEqual({
      email: "ana@example.com",
      plan: "free",
      subscription: null,
      ai: { usedToday: 0, dailyLimit: 50 }
    })
    const stored = await db.session.findFirstOrThrow()
    expect(stored.tokenHash).not.toContain(token)
  })

  it("signs in to the same account again", async () => {
    await post("/api/auth/session", {
      email: "ana@example.com",
      code: await codeFor("ana@example.com")
    })
    clock.advance(61_000)
    const again = await post("/api/auth/session", {
      email: "ana@example.com",
      code: await codeFor("ana@example.com")
    })
    expect(again.statusCode).toBe(200)
    expect(await db.user.count()).toBe(1)
    expect(await db.session.count()).toBe(2)
  })

  it("refuses a wrong code, and stops after five wrong guesses", async () => {
    const code = await codeFor("ana@example.com")
    const wrong = code === "000000" ? "111111" : "000000"
    for (let i = 0; i < 5; i++) {
      const guess = await post("/api/auth/session", {
        email: "ana@example.com",
        code: wrong
      })
      expect(guess.json().error.code).toBe("invalid_code")
    }
    const right = await post("/api/auth/session", { email: "ana@example.com", code })
    expect(right.statusCode).toBe(400)
    expect(right.json().error.code).toBe("code_expired")
  })

  it("counts every guess even when they arrive together", async () => {
    const code = await codeFor("ana@example.com")
    const wrong = code === "000000" ? "111111" : "000000"
    await Promise.all(
      Array.from({ length: 12 }, () =>
        post("/api/auth/session", { email: "ana@example.com", code: wrong })
      )
    )
    expect((await db.loginCode.findFirstOrThrow()).attempts).toBe(5)
  })

  it("takes a code once, and only within ten minutes", async () => {
    const code = await codeFor("ana@example.com")
    expect(
      (await post("/api/auth/session", { email: "ana@example.com", code })).statusCode
    ).toBe(200)
    const twice = await post("/api/auth/session", { email: "ana@example.com", code })
    expect(twice.json().error.code).toBe("code_expired")

    clock.advance(61_000)
    const late = await codeFor("ana@example.com")
    clock.advance(10 * 60_000)
    const expired = await post("/api/auth/session", {
      email: "ana@example.com",
      code: late
    })
    expect(expired.json().error.code).toBe("code_expired")
  })

  it("only honours the latest code sent", async () => {
    const first = await codeFor("ana@example.com")
    clock.advance(61_000)
    const second = await codeFor("ana@example.com")
    if (first !== second) {
      const old = await post("/api/auth/session", {
        email: "ana@example.com",
        code: first
      })
      expect(old.json().error.code).toBe("invalid_code")
    }
    expect(
      (await post("/api/auth/session", { email: "ana@example.com", code: second }))
        .statusCode
    ).toBe(200)
  })

  it("limits how often codes are sent", async () => {
    await codeFor("ana@example.com")
    const soon = await post("/api/auth/code", { email: "ana@example.com" })
    expect(soon.statusCode).toBe(429)
    expect(soon.headers["retry-after"]).toBe("60")
    expect(mailer.sent).toHaveLength(1)
  })

  it("refuses what isn't an email or a code", async () => {
    expect((await post("/api/auth/code", { email: "ana" })).json().error.code).toBe(
      "invalid_request"
    )
    const code = await post("/api/auth/session", {
      email: "ana@example.com",
      code: "12ab"
    })
    expect(code.json().error.code).toBe("invalid_request")
  })
})

describe("sessions", () => {
  async function signIn(): Promise<string> {
    const code = await codeFor("ana@example.com")
    return (await post("/api/auth/session", { email: "ana@example.com", code })).json()
      .token
  }

  it("needs a valid token", async () => {
    for (const authorization of [undefined, "Bearer", "Bearer nope", "Basic abc"]) {
      const response = await app.inject({
        url: "/api/account",
        headers: authorization ? { authorization } : {}
      })
      expect(response.statusCode).toBe(401)
      expect(response.json().error.code).toBe("unauthenticated")
    }
  })

  it("ends when signing out", async () => {
    const token = await signIn()
    const headers = { authorization: `Bearer ${token}` }
    expect(
      (await app.inject({ method: "DELETE", url: "/api/auth/session", headers }))
        .statusCode
    ).toBe(204)
    expect((await app.inject({ url: "/api/account", headers })).statusCode).toBe(401)
  })

  it("lasts while it's used, and ends after 180 days without use", async () => {
    const token = await signIn()
    const headers = { authorization: `Bearer ${token}` }
    clock.advance(170 * 24 * 3600_000)
    expect((await app.inject({ url: "/api/account", headers })).statusCode).toBe(200)
    clock.advance(170 * 24 * 3600_000)
    expect((await app.inject({ url: "/api/account", headers })).statusCode).toBe(200)
    clock.advance(181 * 24 * 3600_000)
    expect((await app.inject({ url: "/api/account", headers })).statusCode).toBe(401)
  })
})
