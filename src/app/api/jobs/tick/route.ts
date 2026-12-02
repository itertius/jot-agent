import { handleSchedule } from "@vercel/schedules";
import { runNotifications } from "@/server/notify";
import { runDueRecurring } from "@/server/recurring";

// Private scheduled function (Vercel Schedules, see vercel.json). It has no
// public URL on Vercel; self-hosters can call runTick() from their own cron.
async function runTick(at: Date) {
  const recurring = await runDueRecurring(at);
  const notifications = await runNotifications(at);
  console.log("tick", { at: at.toISOString(), recurring, notifications });
}

export const POST = handleSchedule(async (metadata) => {
  await runTick(new Date());
  console.log(`schedule ${metadata.name} run ${metadata.executionId}`);
});
