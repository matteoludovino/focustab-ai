import { defineConfig } from "@playwright/test"
import { API, E2E_DATABASE_URL } from "./e2e/paths"

// The extension is loaded from `npm run build:e2e`; the server is started here (built first), with
// fakes for Stripe and the AI, and its emails sent to Mailpit (`npm run db:up` runs both services).
export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { trace: "retain-on-failure" },
  webServer: {
    command: "npm run build -w server && npm run e2e -w server",
    url: `${API}/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      DATABASE_URL: E2E_DATABASE_URL,
      PORT: "8061",
      PUBLIC_URL: API,
      // Helpers sign in from many addresses (X-Forwarded-For), so per-address limits don't add up.
      TRUST_PROXY: "true",
      SMTP_URL: process.env["E2E_SMTP_URL"] ?? "smtp://localhost:1027",
      PAYMENTS_ENV: "e2e",
      LOG_LEVEL: "warn"
    }
  }
})
