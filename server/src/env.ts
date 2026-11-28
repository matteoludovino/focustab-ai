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
    MAIL_FROM: z.string().default("FocusTab AI <nao-responda@focustab.local>")
  })
  .refine((env) => env.NODE_ENV !== "production" || env.SMTP_URL, {
    path: ["SMTP_URL"],
    message: "required in production"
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
