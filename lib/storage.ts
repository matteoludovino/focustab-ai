export async function getStorage<T>(key: string, fallback: T): Promise<T> {
  const result = await chrome.storage.local.get(key)
  const value = result[key]
  return value === undefined ? fallback : (value as T)
}

export async function setStorage<T>(key: string, value: T): Promise<void> {
  await chrome.storage.local.set({ [key]: value })
}

/**
 * Reads, changes and writes one key as a unit. The new tab, the popup and the background all take the
 * same lock (Web Locks are shared by an extension's pages and its service worker), so two of them
 * changing the same list at once can't overwrite each other. `change` returning the value it got
 * writes nothing. Resolves to the value stored afterwards.
 */
export async function updateStorage<T>(
  key: string,
  fallback: T,
  change: (current: T) => T
): Promise<T> {
  return await navigator.locks.request(`focustab:storage:${key}`, async () => {
    const current = await getStorage(key, fallback)
    const next = change(current)
    if (next !== current) await setStorage(key, next)
    return next
  })
}

export function watchStorage<T>(key: string, callback: (value: T) => void): () => void {
  const listener = (
    changes: Record<string, chrome.storage.StorageChange>,
    area: string
  ) => {
    const change = changes[key]
    if (area === "local" && change) {
      callback(change.newValue as T)
    }
  }
  chrome.storage.onChanged.addListener(listener)
  return () => chrome.storage.onChanged.removeListener(listener)
}
