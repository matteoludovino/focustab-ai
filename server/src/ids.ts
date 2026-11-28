import { createHash, randomBytes, randomUUID } from "node:crypto"

export const newId = (): string => randomUUID()

/** A secret for a client to keep (a session token): 256 random bits, URL-safe. */
export const newToken = (): string => randomBytes(32).toString("base64url")

export const sha256 = (value: string): string =>
  createHash("sha256").update(value).digest("hex")
