import { db } from "@/db";
import { schedules } from "@/db/schema";
import { DEFAULT_WORKSPACE } from "@/lib/constants";
import { addActivity } from "@/lib/server/dashboard";
import { errorResponse } from "@/lib/server/http";
import { createVideoJob } from "@/lib/server/jobs";
import { calculateNextRun, ensureSchedule } from "@/lib/server/schedule";
import { listTrends } from "@/lib/server/trends";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const schedule = await ensureSchedule();
    const now = new Date();
    if (!schedule.enabled || !schedule.nextRunAt || schedule.nextRunAt > now) return NextResponse.json({ due: false, schedule });
    const nextRunAt = calculateNextRun(schedule.time, schedule.timezone, schedule.frequency, now);
    const claimed = await db.update(schedules).set({ nextRunAt, lastRunAt: now, lastStatus: "running", lastMessage: "Trend selected; pipeline started.", updatedAt: now }).where(eq(schedules.id, DEFAULT_WORKSPACE)).returning();
    const topic = (await listTrends())[0];
    if (!topic) throw new Error("No trending topic is available for the scheduled run.");
    const result = await createVideoJob({ topic: topic.title, topicExternalId: topic.externalId, language: schedule.language, duration: 60, provider: schedule.provider as "local" | "hyv" | "cloud", autoUpload: schedule.autoUpload, scheduled: true });
    await db.update(schedules).set({ lastStatus: "queued", lastMessage: `${topic.title} · ${result.job.status}` }).where(eq(schedules.id, DEFAULT_WORKSPACE));
    await addActivity(`Scheduled run selected trend #1: ${topic.title}`, "schedule", result.job.id);
    return NextResponse.json({ due: true, schedule: claimed[0], job: result.job, warning: result.warning });
  } catch (error) {
    await db.update(schedules).set({ lastStatus: "failed", lastMessage: error instanceof Error ? error.message : "Scheduled run failed" }).where(eq(schedules.id, DEFAULT_WORKSPACE));
    return errorResponse(error, 500);
  }
}
