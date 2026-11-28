import { z } from "zod"

const schema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().positive().default(8060),
    HOST: z.string().default("0.0.0.0"),
    DATABASE_URL: z.string().min(1),
    /** Behind the platform's proxy: trust X-Forwarded-For for client addresses. */
    TRUST_PROXY: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),
    LOG_LEVEL: z
      .enum(["fatal", "error", "warn", "info", "debug", "silent"])
      .default("info"),
    /** Where email goes (smtp://localhost:1027 is Mailpit). Unset outside production: printed to the log. */
    SMTP_URL: z.url().optional(),
    MAIL_FROM: z.string().default("FocusTab AI <nao-responda@focustab.local>"),
    /** This server's public address, for the pages a browser lands on after paying. */
    PUBLIC_URL: z
      .url()
      .default("http://localhost:8060")
      .transform((url) => url.replace(/\/$/, "")),
    /**
     * Stripe, in test mode only: live keys are refused, so this code can never take real money.
     * Unset outside production, a fake whose checkout is a page of this server stands in.
     */
    STRIPE_SECRET_KEY: z
      .string()
      .regex(/^(sk|rk)_test_\w+$/, "a test-mode secret key (sk_test_… or rk_test_…)")
      .optional(),
    /** The Pro plan's recurring price (price_…). */
    STRIPE_PRICE_ID: z
      .string()
      .regex(/^price_\w+$/, "a price id (price_…)")
      .optional(),
    /** Verifies webhook signatures (the endpoint's, or `stripe listen`'s, whsec_…). */
    STRIPE_WEBHOOK_SECRET: z
      .string()
      .regex(/^whsec_\w+$/, "a webhook signing secret (whsec_…)")
      .optional(),
    /**
     * Which deployment a subscription belongs to, written on it: a Stripe sandbox shared by two
     * deployments sends each the other's events, which this tells apart.
     */
    PAYMENTS_ENV: z
      .string()
      .regex(/^[a-z0-9-]{1,30}$/)
      .default("local"),
    /** Calls Claude for page AI. Unset outside production, canned answers stand in. */
    ANTHROPIC_API_KEY: z.string().startsWith("sk-ant-").optional(),
    /** Where people write about their data (shown in the privacy policy). */
    CONTACT_EMAIL: z.email().optional(),
    /** Page AI answers per Pro user and day: bounds what one account can cost. */
    AI_DAILY_LIMIT: z.coerce.number().int().positive().default(50)
  })
  .refine((env) => env.NODE_ENV !== "production" || env.SMTP_URL, {
    path: ["SMTP_URL"],
    message: "required in production"
  })
  .refine(
    (env) =>
      env.NODE_ENV !== "production" ||
      (env.STRIPE_SECRET_KEY && env.STRIPE_PRICE_ID && env.STRIPE_WEBHOOK_SECRET),
    {
      path: ["STRIPE_SECRET_KEY"],
      message: "Stripe's key, price and webhook secret are required in production"
    }
  )
  .refine((env) => env.NODE_ENV !== "production" || env.CONTACT_EMAIL, {
    path: ["CONTACT_EMAIL"],
    message: "required in production (the privacy policy shows it)"
  })
  .refine((env) => env.NODE_ENV !== "production" || env.ANTHROPIC_API_KEY, {
    path: ["ANTHROPIC_API_KEY"],
    message: "required in production"
  })
  .refine((env) => !env.STRIPE_SECRET_KEY || env.STRIPE_PRICE_ID, {
    path: ["STRIPE_PRICE_ID"],
    message: "required with STRIPE_SECRET_KEY"
  })

export type Env = z.infer<typeof schema>

/** The configuration from environment variables, checked: a bad value stops the server at start. */
export function loadEnv(source: Record<string, string | undefined> = process.env): Env {
  const parsed = schema.safeParse(source)
  if (!parsed.success) {
    const problems = parsed.error.issues.map(
      (issue) => `${issue.path.join(".")}: ${issue.message}`
    )
    throw new Error(`Invalid environment:\n  ${problems.join("\n  ")}`)
  }
  return parsed.data
}
