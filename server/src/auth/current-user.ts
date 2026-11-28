import type { FastifyRequest } from "fastify"
import type { Clock } from "../clock.ts"
import type { Db } from "../db.ts"
import type { User } from "../generated/prisma/client.ts"
import { ApiError } from "../http/errors.ts"
import { sha256 } from "../ids.ts"
import { touchSession } from "./sign-in.ts"

export interface Signed {
  user: User
  sessionId: string
}

/** Who sent the request, from its `Authorization: Bearer <token>`; 401 if no one. */
export async function currentUser(
  db: Db,
  clock: Clock,
  request: FastifyRequest
): Promise<Signed> {
  const header = request.headers.authorization ?? ""
  const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : ""
  const session = token
    ? await db.session.findUnique({
        where: { tokenHash: sha256(token) },
        include: { user: true }
      })
    : null
  const now = clock.now()
  if (!session || session.expiresAt <= now) {
    throw new ApiError(401, "unauthenticated", "Sign in to continue.")
  }
  await touchSession(db, session, now)
  return { user: session.user, sessionId: session.id }
}
