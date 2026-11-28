import { resolve } from "node:path"

/** The extension built for these tests (`npm run build:e2e`): it talks to the server below. */
export const BUILD = resolve("build/chrome-mv3-e2e")
export const GRANTED_BUILD = resolve("test-results/build-with-page-access")

/** The server the tests run (its own port and database, fakes for Stripe and the AI). */
export const API = "http://localhost:8061"
export const E2E_DATABASE_URL =
  process.env["E2E_DATABASE_URL"] ??
  "postgresql://focustab:focustab@localhost:5441/focustab_e2e"
/** Mailpit, where the server's emails land. */
export const MAILPIT = process.env["MAILPIT_URL"] ?? "http://localhost:8027"
