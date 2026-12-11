// Central HTTP client. Every request goes through `request`, so errors are normalised in one place.

/** Base URL of the backend. Set VITE_API_BASE_URL (see .env.example); defaults to the dev proxy at /api. */
const BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "/api").replace(/\/+$/, "")

export type FieldErrors = Record<string, string[]>

/** A failed API call. `message` is always safe to show to the user. */
export class ApiError extends Error {
  readonly status: number
  readonly fieldErrors: FieldErrors
  /** True when no HTTP response was received at all (server down, offline, CORS, DNS). */
  readonly network: boolean

  constructor(message: string, opts: { status?: number; fieldErrors?: FieldErrors; network?: boolean } = {}) {
    super(message)
    this.name = "ApiError"
    this.status = opts.status ?? 0
    this.fieldErrors = opts.fieldErrors ?? {}
    this.network = opts.network ?? false
  }

  /** First message recorded for a field (case-insensitive, e.g. "name" matches "Name"). */
  field(key: string): string | undefined {
    const wanted = key.toLowerCase()
    for (const [k, v] of Object.entries(this.fieldErrors)) {
      if (k.toLowerCase() === wanted && v.length > 0) return v[0]
    }
    return undefined
  }

  get hasFieldErrors() {
    return Object.keys(this.fieldErrors).length > 0
  }
}

/** Turns anything thrown into a user-facing message (never a stack trace). */
export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message
  return "Something went wrong. Please try again."
}

interface ProblemBody {
  title?: unknown
  detail?: unknown
  errors?: unknown
}

function parseProblem(status: number, body: ProblemBody | null): ApiError {
  const fieldErrors: FieldErrors = {}
  if (body && body.errors && typeof body.errors === "object") {
    for (const [k, v] of Object.entries(body.errors as Record<string, unknown>)) {
      const msgs = Array.isArray(v) ? v.filter((m): m is string => typeof m === "string") : []
      if (msgs.length > 0) fieldErrors[k] = msgs
    }
  }
  const detail = typeof body?.detail === "string" ? body.detail : ""
  const title = typeof body?.title === "string" ? body.title : ""

  let message: string
  if (Object.keys(fieldErrors).length > 0) {
    message = Object.values(fieldErrors).flat().join(" ")
  } else if (detail) {
    message = detail
  } else if (title) {
    message = title
  } else if (status === 502 || status === 503 || status === 504) {
    message = "The backend is not reachable right now. Check that it is running, then try again."
  } else if (status >= 500) {
    message = "The server ran into a problem. Please try again in a moment."
  } else {
    message = `The request failed (HTTP ${status}).`
  }
  return new ApiError(message, { status, fieldErrors })
}

async function request<T>(method: string, path: string, opts: { body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
  let res: Response
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: opts.body === undefined ? { Accept: "application/json" } : { Accept: "application/json", "Content-Type": "application/json" },
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      signal: opts.signal,
    })
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err
    throw new ApiError("Cannot reach the server. Check your connection and that the backend is running, then try again.", { network: true })
  }

  const text = await res.text()
  let json: unknown = null
  if (text) {
    try {
      json = JSON.parse(text)
    } catch {
      json = null // e.g. an HTML error page from a proxy
    }
  }

  if (!res.ok) throw parseProblem(res.status, json && typeof json === "object" ? (json as ProblemBody) : null)
  if (json === null) throw new ApiError("The server sent an unreadable response.", { status: res.status })
  return json as T
}

export const api = {
  get: <T>(path: string, signal?: AbortSignal) => request<T>("GET", path, { signal }),
  post: <T>(path: string, body: unknown, signal?: AbortSignal) => request<T>("POST", path, { body, signal }),
  patch: <T>(path: string, body: unknown, signal?: AbortSignal) => request<T>("PATCH", path, { body, signal }),
}
