import { db } from "@/db";
import { uploads, videoJobs } from "@/db/schema";
import { addActivity } from "@/lib/server/dashboard";
import { errorResponse, requiredString } from "@/lib/server/http";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json() as { uploadId?: string; videoId?: string; error?: string };
    const uploadId = requiredString(body.uploadId, "Upload ID", 100);
    const current = (await db.select().from(uploads).where(eq(uploads.id, uploadId)).limit(1))[0];
    if (!current) return NextResponse.json({ error: "Upload not found." }, { status: 404 });
    if (body.error || !body.videoId) {
      const message = body.error || "YouTube response did not include a video ID.";
      const failed = await db.update(uploads).set({ status: "failed", error: message }).where(eq(uploads.id, uploadId)).returning();
      await db.update(videoJobs).set({ status: "ready", stage: "Video ready · upload needs attention", error: message, updatedAt: new Date() }).where(eq(videoJobs.id, current.jobId));
      return NextResponse.json({ upload: failed[0], error: message }, { status: 400 });
    }
    const youtubeUrl = `https://youtu.be/${body.videoId}`;
    const updated = await db.update(uploads).set({ status: "uploaded", progress: 100, youtubeVideoId: body.videoId, youtubeUrl, completedAt: new Date(), error: null }).where(eq(uploads.id, uploadId)).returning();
    await db.update(videoJobs).set({ status: "uploaded", stage: "Published to YouTube", progress: 100, updatedAt: new Date(), error: null }).where(eq(videoJobs.id, current.jobId));
    await addActivity(`Video uploaded ✅ ${updated[0].title}`, "upload", current.jobId);
    return NextResponse.json({ upload: updated[0], youtubeUrl, notification: "Video uploaded ✅" });
  } catch (error) {
    return errorResponse(error);
  }
}
