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
  /** Page AI answers today (São Paulo time) and the daily limit. */
  ai: { usedToday: number; dailyLimit: number }
}

export interface SessionCreated {
  /** Sent back as `Authorization: Bearer <token>`. */
  token: string
  account: Account
}

export interface ApiErrorBody {
  error: { code: string; message: string }
}

/**
 * The most page text the AI reads (about 25-30K tokens). The extension sends at most this much and
 * says whether it cut the page; the answer then says only the start was read.
 */
export const MAX_PAGE_CHARS = 100_000

export type PageTask = "summary" | "checklist"

export interface PageAIRequest {
  task: PageTask
  page: { title: string; url: string; text: string; cut: boolean }
}

export interface PageAIAnswer {
  items: string[]
  /** Whether only the start of the page was read. */
  truncated: boolean
}
