import type { FastifyError, FastifyReply, FastifyRequest } from "fastify"
import { ZodError } from "zod"

/** A failure the client can act on: an HTTP status and a stable code (the message is for people). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly headers: Record<string, string> = {},
    cause?: unknown
  ) {
    super(message, { cause })
    this.name = "ApiError"
  }
}

/** Every error answers as `{ error: { code, message } }`. */
export function errorHandler(
  error: FastifyError | Error,
  request: FastifyRequest,
  reply: FastifyReply
) {
  if (error instanceof ApiError) {
    return reply
      .status(error.status)
      .headers(error.headers)
      .send({ error: { code: error.code, message: error.message } })
  }
  if (error instanceof ZodError) {
    return reply.status(400).send({
      error: {
        code: "invalid_request",
        message: error.issues
          .map((issue) => `${issue.path.join(".") || "body"}: ${issue.message}`)
          .join("; ")
      }
    })
  }
  const status = "statusCode" in error && error.statusCode ? error.statusCode : 500
  if (status >= 500) request.log.error(error)
  return reply.status(status).send({
    error: {
      code: status >= 500 ? "internal" : "invalid_request",
      message: status >= 500 ? "Something went wrong." : error.message
    }
  })
}
