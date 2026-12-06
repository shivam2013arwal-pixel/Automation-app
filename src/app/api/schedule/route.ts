import { db } from "@/db";
import { schedules } from "@/db/schema";
import { DEFAULT_WORKSPACE } from "@/lib/constants";
import { addActivity } from "@/lib/server/dashboard";
import { errorResponse } from "@/lib/server/http";
import { calculateNextRun, ensureSchedule } from "@/lib/server/schedule";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request) {
  try {
    await ensureSchedule();
    const body = await request.json() as Record<string, unknown>;
    const current = await ensureSchedule();
    const time = typeof body.time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(body.time) ? body.time : current.time;
    const timezone = typeof body.timezone === "string" ? body.timezone : current.timezone;
    const frequency = body.frequency === "weekdays" ? "weekdays" : body.frequency === "daily" ? "daily" : current.frequency;
    const enabled = typeof body.enabled === "boolean" ? body.enabled : current.enabled;
    const language = ["Hinglish", "Hindi", "English"].includes(String(body.language)) ? String(body.language) : current.language;
    const provider = ["local", "hyv", "cloud"].includes(String(body.provider)) ? String(body.provider) : current.provider;
    const autoUpload = typeof body.autoUpload === "boolean" ? body.autoUpload : current.autoUpload;
    const nextRunAt = enabled ? calculateNextRun(time, timezone, frequency) : null;
    const updated = await db.update(schedules).set({ enabled, time, timezone, frequency, language, provider, autoUpload, nextRunAt, updatedAt: new Date() }).where(eq(schedules.id, DEFAULT_WORKSPACE)).returning();
    await addActivity(enabled ? `Autopilot enabled for ${time} (${timezone}).` : "Autopilot paused.", "schedule");
    return NextResponse.json({ schedule: updated[0] });
  } catch (error) {
    return errorResponse(error);
  }
}
