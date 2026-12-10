import { NextResponse, type NextRequest } from "next/server";
import { authContext } from "@/lib/api/context";
import { handle, json } from "@/lib/api/handler";
import { requireRole } from "@/lib/auth/rbac";
import { processMorningStationReminders } from "@/services/morningReminderService";

function verifyCronSecret(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return true;
  const authHeader = req.headers.get("authorization");
  if (authHeader === `Bearer ${secret}`) return true;
  const cronHeader = req.headers.get("x-vercel-cron");
  return !!cronHeader;
}

/**
 * Scheduled daily in the early morning Ethiopian time (07:00 EAT / 04:00 UTC)
 * via Vercel Cron to remind each station's assigned operational/branch admins
 * to update their station's fuel status.
 */
export async function GET(req: NextRequest) {
  if (!verifyCronSecret(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const forceParam = req.nextUrl.searchParams.get("force");
    const force = forceParam === "1" || forceParam === "true";
    const result = await processMorningStationReminders({ force });
    return NextResponse.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[cron/morning-reminders] Error:", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/** Manual trigger for Super Admins to send morning update reminders on demand. */
export const POST = handle(async (req) => {
  const { actor } = await authContext(req, { write: true });
  requireRole(actor, "SUPER_ADMIN");

  const { searchParams } = new URL(req.url);
  const forceParam = searchParams.get("force");
  const force = forceParam === "1" || forceParam === "true";
  const result = await processMorningStationReminders({ force });
  return json(result);
});
