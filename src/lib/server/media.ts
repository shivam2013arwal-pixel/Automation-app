import "server-only";
import { db } from "@/db";
import { videoJobs } from "@/db/schema";
import { addActivity } from "@/lib/server/dashboard";
import { eq } from "drizzle-orm";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

export async function saveJobMedia(jobId: string, bytes: Buffer, mimeType: string) {
  if (!bytes.length) throw new Error("The video file is empty.");
  if (bytes.length > 500 * 1024 * 1024) throw new Error("Video exceeds the 500 MB workspace limit.");
  const extension = mimeType.includes("webm") ? "webm" : "mp4";
  const directory = path.join(process.cwd(), "public", "generated");
  await mkdir(directory, { recursive: true });
  const fileName = `${jobId}.${extension}`;
  await writeFile(path.join(directory, fileName), bytes);
  const videoUrl = `/generated/${fileName}?v=${Date.now()}`;
  const updated = await db.update(videoJobs).set({
    videoUrl,
    mimeType,
    status: "ready",
    stage: "Video ready to review",
    progress: 100,
    readyAt: new Date(),
    updatedAt: new Date(),
    error: null,
  }).where(eq(videoJobs.id, jobId)).returning();
  if (!updated[0]) throw new Error("Video job not found.");
  await addActivity(`Video is ready: ${updated[0].topic}`, "video", jobId);
  return updated[0];
}
