import { apiRoute } from "@/lib/api-route";
import { agentTools } from "@/server/agent-tools";

export const GET = apiRoute(async (_req, userId) => agentTools.list_categories.run(userId));

export const POST = apiRoute(async (req, userId) => {
  const input = agentTools.create_category.input.parse(await req.json());
  return Response.json(await agentTools.create_category.run(userId, input), { status: 201 });
});
