import type { ApiErrorBody } from "~shared/api"

/** The FocusTab server (set per build in .env.development / .env.production). */
export const API_URL = (
  process.env.PLASMO_PUBLIC_API_URL ?? "http://localhost:8060"
).replace(/\/$/, "")

/** A failed call: the server's status and error code, or status 0 and "offline" if it wasn't reached. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string
  ) {
    super(message)
    this.name = "ApiError"
  }
}

/** Calls the server; resolves to the JSON answer (undefined for 204), or throws ApiError. */
export async function api<T>(
  path: string,
  options: { method?: string; body?: unknown; token?: string | null } = {}
): Promise<T> {
  const headers: Record<string, string> = {}
  if (options.body !== undefined) headers["content-type"] = "application/json"
  if (options.token) headers["authorization"] = `Bearer ${options.token}`
  let response: Response
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body)
    })
  } catch (error) {
    throw new ApiError(
      0,
      "offline",
      error instanceof Error ? error.message : String(error)
    )
  }
  if (response.status === 204) return undefined as T
  const body = await response.json().catch(() => null)
  if (!response.ok) {
    const failure = (body as ApiErrorBody | null)?.error
    throw new ApiError(
      response.status,
      failure?.code ?? "failed",
      failure?.message ?? `HTTP ${response.status}`
    )
  }
  return body as T
}
