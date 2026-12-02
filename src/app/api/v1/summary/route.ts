import { apiRoute, searchObject } from "@/lib/api-route";
import { agentTools } from "@/server/agent-tools";

/** GET /api/v1/summary?period=month&date=2026-12-03 */
export const GET = apiRoute(async (req, userId) => {
  const input = agentTools.get_summary.input.parse(searchObject(req));
  return agentTools.get_summary.run(userId, input);
});
