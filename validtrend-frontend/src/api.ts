const BASE = (import.meta.env.VITE_API_URL || "/api").replace(/\/+$/, "");
export const SITE_ROOT = BASE.replace(/\/api$/, "");
export const cardUrl = (id: number) => `${BASE}/trends/${id}/card.png`;

export class ApiError extends Error {
  status: number;
  field?: string;
  path?: string;
  constructor(status: number, message: string, body: { field?: string; path?: string } = {}) {
    super(message);
    this.status = status;
    this.field = body.field;
    this.path = body.path;
  }
}

export async function api<T>(path: string, options: { method?: string; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(BASE + path, {
      method: options.method ?? "GET",
      credentials: BASE.startsWith("http") ? "include" : "same-origin",
      headers: options.body === undefined ? undefined : { "content-type": "application/json" },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
    });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new ApiError(0, "We could not reach ValidTrend. Check your connection and try again.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) {
    throw new ApiError(response.status, data?.error ?? "Something went wrong on our side. Try again.", data ?? {});
  }
  return data as T;
}

export const messageOf = (error: unknown) => (error instanceof ApiError ? error.message : "Something went wrong. Try again.");
