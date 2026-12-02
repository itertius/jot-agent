import { apiRoute, searchObject } from "@/lib/api-route";
import { agentTools } from "@/server/agent-tools";

/** GET /api/v1/transactions?period=month&date=2026-12-01&type=expense&category=Food&q=coffee&limit=50 */
export const GET = apiRoute(async (req, userId) => {
  const q = searchObject(req);
  const input = agentTools.list_transactions.input.parse({
    ...q,
    limit: q.limit ? Number(q.limit) : undefined,
    needs_review: q.needs_review ? q.needs_review === "true" : undefined,
  });
  return agentTools.list_transactions.run(userId, input);
});

/** POST /api/v1/transactions {type, amount, category?, counterparty?, note?, occurred_at?, currency?} */
export const POST = apiRoute(async (req, userId) => {
  const input = agentTools.add_transaction.input.parse(await req.json());
  return Response.json(await agentTools.add_transaction.run(userId, input), { status: 201 });
});
