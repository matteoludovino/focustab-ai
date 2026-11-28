import {
  chromium,
  test as base,
  type BrowserContext,
  type Page,
  type Worker
} from "@playwright/test"
import { mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { API, BUILD } from "./paths"

export interface Extension {
  context: BrowserContext
  worker: Worker
  id: string
  /** Opens one of the extension's pages (newtab.html, popup.html, options.html). */
  open(page: string): Promise<Page>
  /** Writes to the extension's storage. */
  store(values: Record<string, unknown>): Promise<void>
  /** Reads one key from the extension's storage. */
  read<T>(key: string): Promise<T | undefined>
}

/**
 * Any website: every http(s) page but the FocusTab server is served locally, so the tests need no
 * network.
 */
export const SITE = "https://example.com/"
export const SITE_HTML =
  "<title>Como manter o foco</title><h1>Como manter o foco</h1><p>Desligue as notificações.</p>"

/** Starts Chromium with the extension; the same profile can be launched again, as after a restart. */
export async function launch(
  profile: string,
  build = BUILD,
  options: { locale?: string; viewport?: { width: number; height: number } } = {}
): Promise<Extension> {
  const context = await chromium.launchPersistentContext(profile, {
    ...options,
    channel: "chromium",
    args: [`--disable-extensions-except=${build}`, `--load-extension=${build}`]
  })
  const apiHost = new URL(API).host
  await context.route(
    (url) => url.protocol.startsWith("http") && url.host !== apiHost,
    (route) => route.fulfill({ contentType: "text/html; charset=utf-8", body: SITE_HTML })
  )
  const worker =
    context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker"))
  const id = new URL(worker.url()).host
  return {
    context,
    worker,
    id,
    async open(page) {
      const tab = await context.newPage()
      await tab.goto(`chrome-extension://${id}/${page}`)
      return tab
    },
    store: (values) =>
      worker.evaluate((values) => chrome.storage.local.set(values), values),
    read: (key) =>
      worker.evaluate(
        async (key) => (await chrome.storage.local.get(key))[key],
        key
      ) as never
  }
}

/** Navigates a new tab; "blocked" if the extension blocked it. */
export async function visit(
  context: BrowserContext,
  url: string
): Promise<"blocked" | "loaded"> {
  const page = await context.newPage()
  try {
    await page.goto(url)
    return "loaded"
  } catch (error) {
    if (/ERR_BLOCKED_BY_CLIENT/.test(String(error))) return "blocked"
    throw error
  } finally {
    await page.close()
  }
}

export function newProfile(): string {
  return mkdtempSync(join(tmpdir(), "focustab-e2e-"))
}

export const test = base.extend<{ profile: string; extension: Extension }>({
  profile: async ({}, use) => use(newProfile()),
  extension: async ({ profile }, use) => {
    const extension = await launch(profile)
    await use(extension)
    await extension.context.close()
  }
})

export { expect } from "@playwright/test"
