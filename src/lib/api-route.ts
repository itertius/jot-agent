import "server-only";
import { ZodError } from "zod";
import { NotFoundError } from "@/server/categories";
import { RateLimitedError, requireApiUser, UnauthorizedError } from "./api-auth";
import { SlipInputError } from "./slips/ingest";

/** Wrap a REST handler: authenticates (API key or session) and maps errors to JSON. */
export function apiRoute<C>(fn: (req: Request, userId: string, ctx: C) => Promise<unknown>) {
  return async (req: Request, ctx: C) => {
    try {
      const userId = await requireApiUser(req);
      const data = await fn(req, userId, ctx);
      if (data instanceof Response) return data;
      return Response.json(data ?? { ok: true });
    } catch (err) {
      if (err instanceof RateLimitedError)
        return Response.json(
          { error: err.message },
          { status: 429, headers: { "Retry-After": String(Math.ceil(err.retryAfterMs / 1000)) } },
        );
      if (err instanceof UnauthorizedError) return Response.json({ error: err.message }, { status: 401 });
      if (err instanceof NotFoundError) return Response.json({ error: err.message }, { status: 404 });
      if (err instanceof ZodError)
        return Response.json({ error: "Invalid input", issues: err.issues }, { status: 400 });
      if (err instanceof SlipInputError) return Response.json({ error: err.message }, { status: 400 });
      if (err instanceof SyntaxError) return Response.json({ error: "Invalid JSON" }, { status: 400 });
      console.error(err);
      return Response.json({ error: "Internal error" }, { status: 500 });
    }
  };
}

export function searchObject(req: Request) {
  return Object.fromEntries(new URL(req.url).searchParams);
}
