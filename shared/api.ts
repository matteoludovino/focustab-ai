/**
 * The server's HTTP contract, shared by the extension and the server (types only: the extension
 * bundles nothing from here). Errors answer as `ApiErrorBody`, with a stable `code`.
 */

export type Plan = "free" | "pro"

export interface Account {
  email: string
  plan: Plan
  /** The latest subscription, if the account ever subscribed. */
  subscription: {
    /** Stripe's status: active, trialing, past_due, canceled, unpaid… */
    status: string
    /** When the paid period ends (ISO 8601). */
    renewsAt: string | null
    /** Cancelled, staying Pro until `renewsAt`. */
    cancelAtPeriodEnd: boolean
  } | null
}

export interface SessionCreated {
  /** Sent back as `Authorization: Bearer <token>`. */
  token: string
  account: Account
}

export interface ApiErrorBody {
  error: { code: string; message: string }
}
