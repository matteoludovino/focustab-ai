import type { Clock } from "../clock.ts"
import type { Db } from "../db.ts"

/** Today in São Paulo (the users' day), as YYYY-MM-DD. */
export function today(clock: Clock): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(
    clock.now()
  )
}

/** Each user's page AI answers per day, against a limit that bounds what one account can cost. */
export class AiUsage {
  constructor(
    private readonly db: Db,
    private readonly clock: Clock,
    readonly dailyLimit: number
  ) {}

  async usedToday(userId: string): Promise<number> {
    const row = await this.db.aiUsage.findUnique({
      where: { userId_day: { userId, day: new Date(`${today(this.clock)}T00:00:00Z`) } }
    })
    return row?.count ?? 0
  }

  /**
   * Takes one of today's uses, in one statement (so concurrent requests can't pass the limit);
   * returns the day it was taken from, or null if none is left.
   */
  async take(userId: string): Promise<string | null> {
    const day = today(this.clock)
    const rows = await this.db.$queryRaw<{ count: number }[]>`
      INSERT INTO ai_usage ("userId", day, count) VALUES (${userId}::uuid, ${day}::date, 1)
      ON CONFLICT ("userId", day) DO UPDATE SET count = ai_usage.count + 1
        WHERE ai_usage.count < ${this.dailyLimit}
      RETURNING count`
    return rows.length > 0 ? day : null
  }

  /** Gives a use back (the answer failed). */
  async giveBack(userId: string, day: string): Promise<void> {
    await this.db.$executeRaw`
      UPDATE ai_usage SET count = count - 1 WHERE "userId" = ${userId}::uuid AND day = ${day}::date AND count > 0`
  }
}
