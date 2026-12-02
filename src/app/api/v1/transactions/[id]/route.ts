import { apiRoute } from "@/lib/api-route";
import { agentTools, txView } from "@/server/agent-tools";
import { getTransaction } from "@/server/transactions";

type Ctx = RouteContext<"/api/v1/transactions/[id]">;

export const GET = apiRoute<Ctx>(async (_req, userId, ctx) => {
  const { id } = await ctx.params;
  return { transaction: txView(await getTransaction(userId, id)) };
});

export const PATCH = apiRoute<Ctx>(async (req, userId, ctx) => {
  const { id } = await ctx.params;
  const input = agentTools.update_transaction.input.parse({ ...(await req.json()), id });
  return agentTools.update_transaction.run(userId, input);
});

export const DELETE = apiRoute<Ctx>(async (_req, userId, ctx) => {
  const { id } = await ctx.params;
  return agentTools.delete_transaction.run(userId, { id });
});
