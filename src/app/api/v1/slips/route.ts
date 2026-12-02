import { apiRoute } from "@/lib/api-route";
import { fromFile, SlipInputError } from "@/lib/slips/ingest";
import { agentTools, txView } from "@/server/agent-tools";
import { processSlip } from "@/server/slips";

export const maxDuration = 120;

/**
 * POST /api/v1/slips
 *  - multipart/form-data: file=<image>, note=<text?>
 *  - application/json: { image_url | image_base64, note? }
 */
export const POST = apiRoute(async (req, userId) => {
  const type = req.headers.get("content-type") ?? "";
  if (type.startsWith("multipart/form-data")) {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new SlipInputError("Missing file field");
    const note = form.get("note");
    const r = await processSlip(userId, await fromFile(file), {
      note: typeof note === "string" ? note : null,
      via: "api",
    });
    return Response.json(
      {
        status: r.status,
        message: r.message,
        slip_id: r.slip.id,
        transaction: txView(r.transaction),
        error: r.slip.error,
      },
      { status: r.status === "done" ? 201 : 200 },
    );
  }
  const input = agentTools.upload_slip.input.parse(await req.json());
  return agentTools.upload_slip.run(userId, input);
});
