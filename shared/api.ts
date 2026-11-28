/**
 * The server's HTTP contract, shared by the extension and the server (types only: the extension
 * bundles nothing from here). Errors answer as `ApiErrorBody`, with a stable `code`.
 */

export type Plan = "free" | "pro"

export interface Account {
  email: string
  plan: Plan
}

export interface SessionCreated {
  /** Sent back as `Authorization: Bearer <token>`. */
  token: string
  account: Account
}

export interface ApiErrorBody {
  error: { code: string; message: string }
}
