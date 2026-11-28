import type { Account, SessionCreated } from "~shared/api"
import { api, ApiError } from "~lib/api"
import { FREE_LIMITS, PRO_LIMITS, STORAGE_KEYS } from "~lib/constants"
import { getStorage, setStorage } from "~lib/storage"

/**
 * The signed-in account. The session token stays in this browser; the account (plan, subscription,
 * AI use) is cached in storage for every view, and refreshed from the server when a view opens. The
 * cached plan only unlocks this browser's own limits (tasks, notes, blocked sites): what costs money,
 * the page AI, is checked by the server.
 */

export const getToken = () => getStorage<string | null>(STORAGE_KEYS.SESSION, null)
export const getAccount = () => getStorage<Account | null>(STORAGE_KEYS.ACCOUNT, null)

export async function getPlanLimits() {
  return (await getAccount())?.plan === "pro" ? PRO_LIMITS : FREE_LIMITS
}

/** Emails a sign-in code. */
export function requestCode(email: string): Promise<void> {
  return api("/api/auth/code", { method: "POST", body: { email } })
}

export async function signIn(email: string, code: string): Promise<Account> {
  const { token, account } = await api<SessionCreated>("/api/auth/session", {
    method: "POST",
    body: { email, code }
  })
  await chrome.storage.local.set({
    [STORAGE_KEYS.SESSION]: token,
    [STORAGE_KEYS.ACCOUNT]: account
  })
  return account
}

/** Forgets the session here (and ends it on the server when it can be reached). */
export async function signOut(): Promise<void> {
  const token = await getToken()
  await chrome.storage.local.remove([STORAGE_KEYS.SESSION, STORAGE_KEYS.ACCOUNT])
  if (token)
    await api("/api/auth/session", { method: "DELETE", token }).catch(() => undefined)
}

/** Deletes the account on the server (cancelling any subscription), then forgets it here. */
export async function deleteAccount(): Promise<void> {
  await api("/api/account", { method: "DELETE", token: await getToken() })
  await chrome.storage.local.remove([STORAGE_KEYS.SESSION, STORAGE_KEYS.ACCOUNT])
}

/** Reads the account again; signs out here if the server no longer knows the session. */
export async function refreshAccount(): Promise<Account | null> {
  const token = await getToken()
  if (!token) return null
  try {
    const account = await api<Account>("/api/account", { token })
    await setStorage(STORAGE_KEYS.ACCOUNT, account)
    return account
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      await chrome.storage.local.remove([STORAGE_KEYS.SESSION, STORAGE_KEYS.ACCOUNT])
      return null
    }
    return getAccount() // offline: keep what's known
  }
}

/** Opens Stripe's checkout (or the portal, for a subscriber) in a new tab. */
export async function openBilling(page: "checkout" | "portal"): Promise<void> {
  const { url } = await api<{ url: string }>(`/api/billing/${page}`, {
    method: "POST",
    token: await getToken()
  })
  await chrome.tabs.create({ url })
}
