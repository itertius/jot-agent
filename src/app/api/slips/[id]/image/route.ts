import { requireApiUser, UnauthorizedError } from "@/lib/api-auth";
import { NotFoundError } from "@/server/categories";
import { getSlipImage } from "@/server/slips";

export async function GET(req: Request, ctx: RouteContext<"/api/slips/[id]/image">) {
  try {
    const userId = await requireApiUser(req);
    const { id } = await ctx.params;
    const img = await getSlipImage(userId, id);
    return new Response(img.stream, {
      headers: {
        "Content-Type": img.contentType,
        "Cache-Control": "private, max-age=3600",
        "Content-Security-Policy": "default-src 'none'",
      },
    });
  } catch (err) {
    if (err instanceof UnauthorizedError) return new Response("Unauthorized", { status: 401 });
    if (err instanceof NotFoundError) return new Response("Not found", { status: 404 });
    throw err;
  }
}
