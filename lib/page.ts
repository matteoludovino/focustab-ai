/** A page the extension isn't allowed to read (the browser's own pages, the Web Store, other extensions). */
export class PageUnreadable extends Error {}

export interface PageContent {
  title: string
  url: string
  text: string
}

/**
 * Reads the visible text of the page in the current window's active tab. Meant for the toolbar popup:
 * opening it is what grants `activeTab`, so the active tab is the page the user is on and may be read.
 */
export async function readActivePage(): Promise<PageContent> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (!tab?.id || !/^(https?|file):/.test(tab.url ?? "")) throw new PageUnreadable()
  let text: unknown
  try {
    const [injection] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => document.body?.innerText ?? ""
    })
    text = injection?.result
  } catch {
    throw new PageUnreadable()
  }
  return {
    title: tab.title ?? tab.url ?? "",
    url: tab.url ?? "",
    text: typeof text === "string" ? text.trim() : ""
  }
}
