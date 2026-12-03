import { apiRoute } from "@/lib/api-route";
import { getSyncStamp } from "@/server/sync";

/** Cheap "has anything changed?" check used by open pages to stay in sync across devices and agents. */
export const GET = apiRoute(async (_req, userId) => {
  const stamp = await getSyncStamp(userId);
  return Response.json({ stamp }, { headers: { "Cache-Control": "no-store" } });
});
