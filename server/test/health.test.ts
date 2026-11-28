import { afterAll, expect, it } from "vitest"
import { db, testApp } from "./support.ts"

const app = await testApp()
afterAll(() => app.close())

it("answers health checks once the database answers", async () => {
  const response = await app.inject({ method: "GET", url: "/health" })
  expect(response.statusCode).toBe(200)
  expect(response.json()).toEqual({ ok: true })
  expect(await db.user.count()).toBe(0)
})
