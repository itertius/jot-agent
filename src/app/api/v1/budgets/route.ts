import { apiRoute, searchObject } from "@/lib/api-route";
import { agentTools } from "@/server/agent-tools";

export const GET = apiRoute(async (req, userId) =>
  agentTools.get_budget_status.run(userId, agentTools.get_budget_status.input.parse(searchObject(req))),
);

export const PUT = apiRoute(async (req, userId) =>
  agentTools.set_budget.run(userId, agentTools.set_budget.input.parse(await req.json())),
);
