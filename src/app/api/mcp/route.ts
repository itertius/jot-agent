import type { CallToolResult, ServerContext } from "@modelcontextprotocol/server";
import { createMcpHandler, withMcpAuth } from "mcp-handler";
import { ZodError } from "zod";
import { RateLimitedError, verifyKey } from "@/lib/api-auth";
import { SlipInputError } from "@/lib/slips/ingest";
import { agentTools } from "@/server/agent-tools";
import { NotFoundError } from "@/server/categories";

const INSTRUCTIONS = `jot is the user's income & expense ledger (default currency THB, timezone Asia/Bangkok unless settings say otherwise).
- When the user shares a bank slip / receipt image, call upload_slip with the image URL. Report amount, payee and category back. If needs_review is true, ask the user to confirm the category or direction.
- For "spent 120 on lunch" style messages, call add_transaction (type expense). For money received, type income.
- For questions like "how much did I spend this month", call get_summary. For "can I afford X", call get_budget_status.
- Never delete without explicit confirmation.`;

const handler = createMcpHandler(
  (server) => {
    for (const [name, tool] of Object.entries(agentTools)) {
      const callback = async (args: unknown, ctx: ServerContext): Promise<CallToolResult> => {
        const userId = ctx.http?.authInfo?.extra?.userId as string | undefined;
        if (!userId)
          return {
            isError: true,
            content: [{ type: "text", text: "Unauthorized" }],
          };
        try {
          // biome-ignore lint/suspicious/noExplicitAny: each tool validates its own input schema
          const data = await (tool.run as (u: string, i: any) => Promise<unknown>)(userId, args);
          return { content: [{ type: "text", text: JSON.stringify(data) }] };
        } catch (err) {
          const message =
            err instanceof ZodError
              ? err.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")
              : err instanceof NotFoundError || err instanceof SlipInputError
                ? err.message
                : "Internal error";
          if (message === "Internal error") console.error(`mcp tool ${name} failed`, err);
          return { isError: true, content: [{ type: "text", text: message }] };
        }
      };
      server.registerTool(
        name,
        {
          title: tool.title,
          description: tool.description,
          inputSchema: tool.input,
        },
        callback as never,
      );
    }
  },
  {
    serverInfo: { name: "jot", version: "0.1.0" },
    instructions: INSTRUCTIONS,
  },
);

const authedInner = withMcpAuth(
  handler,
  async (_req, token) => {
    const userId = await verifyKey(token ?? null);
    if (!userId) return undefined;
    return {
      token: token!,
      clientId: "jot-api-key",
      scopes: ["jot"],
      extra: { userId },
    };
  },
  { required: true },
);

async function authed(req: Request) {
  try {
    return await authedInner(req);
  } catch (err) {
    if (err instanceof RateLimitedError) {
      return Response.json(
        { error: "rate_limited", error_description: err.message },
        { status: 429, headers: { "Retry-After": String(Math.ceil(err.retryAfterMs / 1000)) } },
      );
    }
    throw err;
  }
}

export const maxDuration = 120;
export { authed as GET, authed as POST, authed as DELETE };
