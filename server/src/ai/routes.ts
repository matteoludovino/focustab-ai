import type { FastifyInstance } from "fastify"
import { z } from "zod"
import { MAX_PAGE_CHARS, type PageAIAnswer } from "../../../shared/api.ts"
import type { Deps } from "../app.ts"
import { currentUser } from "../auth/current-user.ts"
import type { Subscriptions } from "../billing/subscriptions.ts"
import { ApiError } from "../http/errors.ts"
import type { RateLimiter } from "../http/rate-limiter.ts"
import { AIError, type AIErrorCode } from "./page-ai.ts"
import type { AiUsage } from "./usage.ts"

const body = z.object({
  task: z.enum(["summary", "checklist"]),
  page: z.object({
    title: z.string().max(500),
    url: z.string().max(2048),
    text: z.string().trim().min(1).max(MAX_PAGE_CHARS),
    cut: z.boolean()
  })
})

/** How each AI failure reaches the extension. */
const FAILURES: Record<AIErrorCode, [status: number, code: string, message: string]> = {
  refused: [422, "ai_refused", "The AI declined to answer about this page."],
  rate_limited: [503, "ai_unavailable", "The AI is busy. Try again shortly."],
  overloaded: [503, "ai_unavailable", "The AI is busy. Try again shortly."],
  offline: [503, "ai_unavailable", "The AI can't be reached. Try again shortly."],
  invalid_key: [503, "ai_unavailable", "The AI can't be reached. Try again shortly."],
  failed: [502, "ai_failed", "The AI couldn't answer. Try again."]
}

export function aiRoutes(
  app: FastifyInstance,
  deps: Deps,
  subscriptions: Subscriptions,
  usage: AiUsage,
  limiter: RateLimiter
) {
  app.post("/api/ai/page", async (request): Promise<PageAIAnswer> => {
    const { user } = await currentUser(deps.db, deps.clock, request)
    const { task, page } = body.parse(request.body)
    if (!(await subscriptions.isPro(user.id))) {
      throw new ApiError(402, "pro_required", "Page AI is a Pro feature.")
    }
    limiter.hit(`ai:${user.id}`, { max: 10, windowMs: 60_000 })
    const day = await usage.take(user.id)
    if (!day) {
      throw new ApiError(
        429,
        "ai_quota",
        `Today's ${usage.dailyLimit} page AI answers are used up.`
      )
    }
    try {
      const items = await deps.ai.ask(task, page)
      return { items, truncated: page.cut }
    } catch (error) {
      await usage.giveBack(user.id, day)
      if (!(error instanceof AIError)) throw error
      if (error.code === "invalid_key")
        request.log.error(error, "the Anthropic key was refused")
      else
        request.log.warn({ code: error.code, message: error.message }, "page AI failed")
      const [status, code, message] = FAILURES[error.code]
      throw new ApiError(status, code, message)
    }
  })
}
