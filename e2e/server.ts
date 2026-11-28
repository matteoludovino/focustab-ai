import type { Account, SessionCreated } from "../shared/api"
import type { Extension } from "./fixtures"
import { API, MAILPIT } from "./paths"

/** A fresh address per test, so tests running together never share an account. */
export const newEmail = (label = "pessoa") =>
  `${label}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}@example.com`

/** A made-up client address per call: the server's per-address limits apply per test, not per run. */
const someAddress = () =>
  `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      ...(init.body ? { "content-type": "application/json" } : {}),
      "x-forwarded-for": someAddress(),
      ...(init.headers as Record<string, string>)
    }
  })
  if (!response.ok)
    throw new Error(`${path}: ${response.status} ${await response.text()}`)
  return (response.status === 204 ? undefined : await response.json()) as T
}

/** The latest sign-in code emailed to `email` (polls Mailpit until it arrives). */
export async function emailedCode(email: string): Promise<string> {
  for (let attempt = 0; attempt < 50; attempt++) {
    const search = await fetch(
      `${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`
    )
    const { messages } = (await search.json()) as { messages: { Subject: string }[] }
    const code = messages[0]?.Subject.match(/^(\d{6}) /)?.[1]
    if (code) return code
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  throw new Error(`no code emailed to ${email}`)
}

/** Signs in through the API, as the options page does; returns the session. */
export async function signInViaApi(email = newEmail()): Promise<SessionCreated> {
  await call("/api/auth/code", { method: "POST", body: JSON.stringify({ email }) })
  const code = await emailedCode(email)
  return call<SessionCreated>("/api/auth/session", {
    method: "POST",
    body: JSON.stringify({ email, code })
  })
}

/** Subscribes to Pro through the server's simulated checkout, as its page's button does. */
export async function subscribe(token: string): Promise<Account> {
  const { url } = await call<{ url: string }>("/api/billing/checkout", {
    method: "POST",
    headers: { authorization: `Bearer ${token}` }
  })
  const paid = await fetch(url, { method: "POST", redirect: "manual" })
  const landing = paid.headers.get("location")
  if (paid.status !== 303 || !landing) throw new Error(`checkout: ${paid.status}`)
  await fetch(landing) // the success page reads the subscription
  return call<Account>("/api/account", { headers: { authorization: `Bearer ${token}` } })
}

export function account(token: string): Promise<Account> {
  return call<Account>("/api/account", { headers: { authorization: `Bearer ${token}` } })
}

/** Ends a session on the server (as signing out elsewhere, or expiry, would). */
export async function endSession(token: string): Promise<void> {
  await call("/api/auth/session", {
    method: "DELETE",
    headers: { authorization: `Bearer ${token}` }
  })
}

/** Signs the extension in (optionally on Pro) without going through its pages. */
export async function signInExtension(
  extension: Extension,
  { pro = false, email = newEmail() } = {}
): Promise<{ token: string; email: string }> {
  const { token, account: signedIn } = await signInViaApi(email)
  const current = pro ? await subscribe(token) : signedIn
  await extension.store({ "focustab:session": token, "focustab:account": current })
  return { token, email }
}
