import "server-only";
import { auth } from "./auth";

export class RateLimitedError extends Error {
  constructor(public retryAfterMs = 60_000) {
    super("Rate limit exceeded");
    this.name = "RateLimitedError";
  }
}

export class UnauthorizedError extends Error {
  constructor(message = "Invalid or missing API key") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

/** Pull a bearer token / x-api-key from a request. */
export function readApiKey(req: Request): string | null {
  const header = req.headers.get("authorization");
  if (header?.toLowerCase().startsWith("bearer ")) return header.slice(7).trim() || null;
  return req.headers.get("x-api-key")?.trim() || null;
}

/**
 * Verify an API key and return the owning user id (or null).
 * Throws RateLimitedError when the key is over its per-minute limit.
 */
export async function verifyKey(key: string | null): Promise<string | null> {
  if (!key) return null;
  let res: Awaited<ReturnType<typeof auth.api.verifyApiKey>>;
  try {
    res = await auth.api.verifyApiKey({ body: { key } });
  } catch {
    return null;
  }
  if (res.error?.code === "RATE_LIMITED") {
    const details = (res.error as { details?: { tryAgainIn?: number } }).details;
    throw new RateLimitedError(details?.tryAgainIn ?? 60_000);
  }
  if (!res.valid || !res.key) return null;
  return res.key.referenceId;
}

/**
 * Resolve the caller of an API route: API key first, then browser session
 * (so the web UI can share REST endpoints).
 */
export async function requireApiUser(req: Request): Promise<string> {
  const key = readApiKey(req);
  if (key) {
    const userId = await verifyKey(key);
    if (!userId) throw new UnauthorizedError();
    return userId;
  }
  // Cookie sessions are only accepted for same-origin requests on mutating methods (CSRF guard).
  if (req.method !== "GET" && req.method !== "HEAD") {
    const origin = req.headers.get("origin");
    if (!origin || new URL(origin).host !== new URL(req.url).host) throw new UnauthorizedError();
  }
  const session = await auth.api.getSession({ headers: req.headers });
  if (session) return session.user.id;
  throw new UnauthorizedError();
}
