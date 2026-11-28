import type { FastifyInstance } from "fastify"
import { z } from "zod"
import type { Deps } from "../app.ts"
import { currentUser } from "../auth/current-user.ts"
import { ApiError } from "../http/errors.ts"
import type { RateLimiter } from "../http/rate-limiter.ts"
import { FakeBilling } from "./fake-gateway.ts"
import { InvalidSignature } from "./gateway.ts"
import { page } from "./pages.ts"
import type { Subscriptions } from "./subscriptions.ts"

const HOUR = 3600_000

export function billingRoutes(
  app: FastifyInstance,
  deps: Deps,
  subscriptions: Subscriptions,
  limiter: RateLimiter
) {
  const publicUrl = deps.env.PUBLIC_URL

  app.post("/api/billing/checkout", async (request) => {
    const { user } = await currentUser(deps.db, deps.clock, request)
    limiter.hit(`checkout:${user.id}`, { max: 10, windowMs: HOUR })
    const url = await subscriptions.checkout(user, {
      successUrl: `${publicUrl}/billing/done?session_id={CHECKOUT_SESSION_ID}`,
      cancelUrl: `${publicUrl}/billing/canceled`
    })
    return { url }
  })

  app.post("/api/billing/portal", async (request) => {
    const { user } = await currentUser(deps.db, deps.clock, request)
    limiter.hit(`portal:${user.id}`, { max: 20, windowMs: HOUR })
    return { url: await subscriptions.portal(user, `${publicUrl}/billing/closed`) }
  })

  // Stripe's webhook: the signature is checked on the exact bytes sent, so this route reads them raw.
  app.register(async (webhook) => {
    webhook.addContentTypeParser(
      "application/json",
      { parseAs: "buffer" },
      (_request, body, done) => done(null, body)
    )
    webhook.post("/api/billing/webhook", async (request) => {
      let event
      try {
        event = deps.billing.readEvent(
          request.body as Buffer,
          request.headers["stripe-signature"] as string | undefined
        )
      } catch (error) {
        if (error instanceof InvalidSignature) {
          throw new ApiError(
            400,
            "invalid_signature",
            "The webhook signature doesn't match."
          )
        }
        throw error
      }
      if (event.kind === "subscription") await subscriptions.sync(event.subscriptionId)
      return { received: true }
    })
  })

  // Where a finished checkout lands: the subscription is read at once, not left to the webhook.
  app.get("/billing/done", async (request, reply) => {
    const { session_id: sessionId } = z
      .object({ session_id: z.string().max(200).optional() })
      .parse(request.query)
    let confirmed = false
    if (sessionId) {
      try {
        const subscriptionId = await deps.billing.checkoutSubscription(sessionId)
        if (subscriptionId) {
          await subscriptions.sync(subscriptionId)
          confirmed = true
        }
      } catch (error) {
        request.log.warn({ err: error }, "could not confirm a checkout")
      }
    }
    return reply
      .type("text/html")
      .send(
        confirmed
          ? page(
              "Pro ativado",
              "Tudo certo: o FocusTab AI Pro já está liberado. Pode fechar esta aba."
            )
          : page(
              "Recebemos seu pagamento",
              "O Pro aparece na extensão assim que o Stripe confirmar, em instantes. Pode fechar esta aba."
            )
      )
  })

  app.get("/billing/canceled", async (_request, reply) =>
    reply
      .type("text/html")
      .send(page("Assinatura não concluída", "Nada foi cobrado. Pode fechar esta aba."))
  )

  app.get("/billing/closed", async (_request, reply) =>
    reply
      .type("text/html")
      .send(page("Pronto", "Pode fechar esta aba e voltar à extensão."))
  )

  const fake = deps.billing
  if (fake instanceof FakeBilling) {
    // Its pages' buttons post forms (with nothing in them).
    app.addContentTypeParser(
      "application/x-www-form-urlencoded",
      { parseAs: "string" },
      (_request, body, done) => done(null, body)
    )
    app.get("/billing/fake/checkout/:id", async (_request, reply) => {
      return reply
        .type("text/html")
        .send(
          page(
            "Assinar o Pro (simulado)",
            "Pagamento de teste: nada é cobrado.",
            `<form method="post"><button type="submit">Assinar</button></form>`
          )
        )
    })
    app.post("/billing/fake/checkout/:id", async (request, reply) => {
      const next = fake.completeCheckout((request.params as { id: string }).id)
      if (!next) throw new ApiError(404, "not_found", "No such checkout.")
      return reply.redirect(next, 303)
    })
    app.get("/billing/fake/portal/:customer", async (_request, reply) =>
      reply
        .type("text/html")
        .send(
          page(
            "Sua assinatura (simulada)",
            "Cancelar encerra o Pro na hora.",
            `<form method="post"><button type="submit">Cancelar assinatura</button></form>`
          )
        )
    )
    app.post("/billing/fake/portal/:customer", async (request, reply) => {
      const { customer } = request.params as { customer: string }
      for (const subscription of fake.subscriptionsOf(customer)) {
        fake.update(subscription.id, { status: "canceled" })
        await subscriptions.sync(subscription.id)
      }
      const { return: returnUrl } = request.query as { return?: string }
      return reply.redirect(
        returnUrl?.startsWith(publicUrl) ? returnUrl : `${publicUrl}/billing/closed`,
        303
      )
    })
  }
}
