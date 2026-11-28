import { randomInt, timingSafeEqual } from "node:crypto"
import type { Clock } from "../clock.ts"
import type { Db } from "../db.ts"
import type { User } from "../generated/prisma/client.ts"
import { ApiError } from "../http/errors.ts"
import type { RateLimiter } from "../http/rate-limiter.ts"
import { newId, newToken, sha256 } from "../ids.ts"
import type { Mailer } from "../mail/mailer.ts"

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const CODE_TTL_MS = 10 * MINUTE
/** Wrong guesses a code takes before it stops working: 5 in a million. */
const MAX_ATTEMPTS = 5
const SESSION_TTL_MS = 180 * 24 * HOUR

const expired = () =>
  new ApiError(
    400,
    "code_expired",
    "This code expired or was already used: ask for a new one."
  )

/**
 * Signing in by email: the server mails a 6-digit code, and the extension trades it for a session token.
 * The first sign-in creates the account. Only the latest code sent to an address works.
 */
export class SignIn {
  constructor(
    private readonly db: Db,
    private readonly clock: Clock,
    private readonly mailer: Mailer,
    private readonly limiter: RateLimiter
  ) {}

  async sendCode(email: string, ip: string): Promise<void> {
    this.limiter.hit(`code:ip:${ip}`, { max: 20, windowMs: HOUR })
    this.limiter.hit(`code:email:${email}`, { max: 1, windowMs: MINUTE })
    this.limiter.hit(`code:email-hourly:${email}`, { max: 5, windowMs: HOUR })

    const code = String(randomInt(0, 1_000_000)).padStart(6, "0")
    const id = newId()
    const now = this.clock.now()
    await this.db.loginCode.create({
      data: {
        id,
        email,
        codeHash: sha256(`${id}:${code}`),
        createdAt: now,
        expiresAt: new Date(now.getTime() + CODE_TTL_MS)
      }
    })
    await this.mailer.send({
      to: email,
      subject: `${code} é o seu código do FocusTab AI`,
      text:
        `Seu código para entrar no FocusTab AI: ${code}\n\n` +
        "Ele vale por 10 minutos. Se não foi você quem pediu, ignore este e-mail."
    })
  }

  /** Trades a code for a new session; resolves to its token (shown once) and the account. */
  async verify(
    email: string,
    code: string,
    ip: string
  ): Promise<{ token: string; user: User }> {
    this.limiter.hit(`verify:ip:${ip}`, { max: 30, windowMs: HOUR })
    const now = this.clock.now()
    const latest = await this.db.loginCode.findFirst({
      where: { email },
      orderBy: { createdAt: "desc" }
    })
    if (!latest || latest.usedAt || latest.expiresAt <= now) throw expired()

    // Each guess is counted before it's checked, so concurrent guesses can't exceed the limit.
    const counted = await this.db.loginCode.updateMany({
      where: { id: latest.id, usedAt: null, attempts: { lt: MAX_ATTEMPTS } },
      data: { attempts: { increment: 1 } }
    })
    if (counted.count === 0) throw expired()
    const given = Buffer.from(sha256(`${latest.id}:${code}`))
    if (!timingSafeEqual(given, Buffer.from(latest.codeHash))) {
      throw new ApiError(400, "invalid_code", "Wrong code.")
    }
    const consumed = await this.db.loginCode.updateMany({
      where: { id: latest.id, usedAt: null },
      data: { usedAt: now }
    })
    if (consumed.count === 0) throw expired()

    const user = await this.db.user.upsert({
      where: { email },
      create: { id: newId(), email, createdAt: now },
      update: {}
    })
    const token = newToken()
    await this.db.session.create({
      data: {
        id: newId(),
        tokenHash: sha256(token),
        userId: user.id,
        createdAt: now,
        lastUsedAt: now,
        expiresAt: new Date(now.getTime() + SESSION_TTL_MS)
      }
    })
    return { token, user }
  }
}

/** Sessions are used for months: their expiry moves forward with use (written at most hourly). */
export async function touchSession(
  db: Db,
  session: { id: string; lastUsedAt: Date },
  now: Date
): Promise<void> {
  if (now.getTime() - session.lastUsedAt.getTime() < HOUR) return
  await db.session.update({
    where: { id: session.id },
    data: { lastUsedAt: now, expiresAt: new Date(now.getTime() + SESSION_TTL_MS) }
  })
}
