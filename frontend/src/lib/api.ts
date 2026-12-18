export interface FieldError {
  field: string;
  message: string;
}

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }

  // field errors from a 400 response, if any
  get fieldErrors(): Record<string, string> {
    if (!Array.isArray(this.details)) return {};
    const out: Record<string, string> = {};
    for (const d of this.details as FieldError[]) {
      if (d?.field && !out[d.field]) out[d.field] = d.message;
    }
    return out;
  }
}

type Query = Record<string, string | number | boolean | undefined | null | string[]>;

export function toQueryString(query?: Query) {
  if (!query) return "";
  const params = new URLSearchParams();
  for (const [key, val] of Object.entries(query)) {
    if (val === undefined || val === null || val === "") continue;
    if (Array.isArray(val)) {
      if (val.length) params.set(key, val.join(","));
    } else params.set(key, String(val));
  }
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

let onUnauthorized: (() => void) | null = null;
export const setUnauthorizedHandler = (fn: () => void) => {
  onUnauthorized = fn;
};

interface Options {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  query?: Query;
  signal?: AbortSignal;
  // login page handles its own 401
  skipAuthRedirect?: boolean;
}

export interface ApiResponse<T> {
  data: T;
  pagination?: import("./types").Pagination;
}

export async function request<T>(path: string, opts: Options = {}): Promise<ApiResponse<T>> {
  let res: Response;
  try {
    res = await fetch(`/api${path}${toQueryString(opts.query)}`, {
      method: opts.method || "GET",
      headers: opts.body ? { "Content-Type": "application/json" } : undefined,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      credentials: "same-origin",
      signal: opts.signal,
    });
  } catch (err) {
    if ((err as Error).name === "AbortError") throw err;
    throw new ApiError(0, "Can't reach the server. Check your connection.");
  }

  if (res.status === 204) return { data: undefined as T };

  const json = await res.json().catch(() => null);

  if (!res.ok) {
    if (res.status === 401 && !opts.skipAuthRedirect) onUnauthorized?.();
    const message = json?.error?.message || `Request failed (${res.status})`;
    throw new ApiError(res.status, message, json?.error?.details);
  }

  return { data: json?.data as T, pagination: json?.pagination };
}

export const api = {
  get: <T>(path: string, query?: Query, signal?: AbortSignal) => request<T>(path, { query, signal }),
  post: <T>(path: string, body?: unknown, extra?: Partial<Options>) => request<T>(path, { method: "POST", body, ...extra }),
  patch: <T>(path: string, body?: unknown) => request<T>(path, { method: "PATCH", body }),
  del: <T>(path: string) => request<T>(path, { method: "DELETE" }),
};

export const errorMessage = (err: unknown) =>
  err instanceof Error ? err.message : "Something went wrong";
