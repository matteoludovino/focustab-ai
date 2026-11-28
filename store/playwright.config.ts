import { defineConfig } from "@playwright/test"
import e2e from "../playwright.config"

// The Web Store images and the README's GIF, from the real extension and server (`npm run store:assets`).
export default defineConfig({
  ...e2e,
  testDir: ".",
  testMatch: "capture.ts",
  globalSetup: "../e2e/global-setup.ts",
  fullyParallel: false,
  retries: 0,
  reporter: "list",
  timeout: 120_000,
  webServer: e2e.webServer
    ? {
        ...(e2e.webServer as object),
        command: "npm run build -w server && npm run e2e -w server",
        cwd: ".."
      }
    : undefined
})
