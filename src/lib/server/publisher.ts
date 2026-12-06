import "server-only";
import { db } from "@/db";
import { uploads, videoJobs } from "@/db/schema";
import { generateMetadata } from "@/lib/server/ai";
import { addActivity } from "@/lib/server/dashboard";
import { getValidAccessToken } from "@/lib/server/youtube";
import type { VideoScript } from "@/lib/domain";
import { desc, eq } from "drizzle-orm";
import { readFile } from "node:fs/promises";
import path from "node:path";

export async function publishJobInBackground(jobId: string) {
  const job = (await db.select().from(videoJobs).where(eq(videoJobs.id, jobId)).limit(1))[0];
  if (!job?.videoUrl) throw new Error("Background upload requires a saved video.");
  if (job.status === "uploaded") return { alreadyUploaded: true };
  const prior = (await db.select().from(uploads).where(eq(uploads.jobId, jobId)).orderBy(desc(uploads.createdAt)).limit(1))[0];
  if (prior?.status === "uploaded") return { alreadyUploaded: true, upload: prior };
  const { metadata } = await generateMetadata(job.topic, job.script as VideoScript | null);
  const draftValues = { title: metadata.title, description: metadata.description, tags: metadata.tags, hashtags: metadata.hashtags, status: "uploading", progress: 0, error: null };
  const upload = prior
    ? (await db.update(uploads).set(draftValues).where(eq(uploads.id, prior.id)).returning())[0]
    : (await db.insert(uploads).values({ ...draftValues, jobId }).returning())[0];
  await db.update(videoJobs).set({ status: "uploading", stage: "Background upload to YouTube", updatedAt: new Date() }).where(eq(videoJobs.id, jobId));
  try {
    const relative = new URL(job.videoUrl, "http://localhost").pathname.replace(/^\//, "");
    if (!relative.startsWith("generated/")) throw new Error("Background publishing currently supports workspace-generated media only.");
    const bytes = await readFile(path.join(process.cwd(), "public", relative));
    const accessToken = await getValidAccessToken();
    const session = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Length": String(bytes.length), "X-Upload-Content-Type": job.mimeType || "video/mp4" },
      body: JSON.stringify({ snippet: { title: upload.title, description: upload.description, tags: upload.tags, categoryId: "28" }, status: { privacyStatus: "unlisted", selfDeclaredMadeForKids: false, containsSyntheticMedia: true } }),
    });
    if (!session.ok) {
      const payload = await session.json() as { error?: { message?: string } };
      throw new Error(payload.error?.message || "Could not create background YouTube upload session.");
    }
    const location = session.headers.get("location");
    if (!location) throw new Error("YouTube omitted the resumable upload location.");
    const result = await fetch(location, { method: "PUT", headers: { "Content-Type": job.mimeType || "video/mp4", "Content-Length": String(bytes.length) }, body: new Uint8Array(bytes) });
    const resource = await result.json() as { id?: string; error?: { message?: string } };
    if (!result.ok || !resource.id) throw new Error(resource.error?.message || `Background upload failed (${result.status}).`);
    const youtubeUrl = `https://youtu.be/${resource.id}`;
    const completed = await db.update(uploads).set({ status: "uploaded", progress: 100, youtubeVideoId: resource.id, youtubeUrl, fileSize: bytes.length, fileName: path.basename(relative), completedAt: new Date(), error: null }).where(eq(uploads.id, upload.id)).returning();
    await db.update(videoJobs).set({ status: "uploaded", stage: "Published to YouTube by background pilot", progress: 100, updatedAt: new Date() }).where(eq(videoJobs.id, jobId));
    await addActivity(`Video uploaded ✅ ${upload.title}`, "upload", jobId);
    return { upload: completed[0], notification: "Video uploaded ✅" };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Background upload failed.";
    await db.update(uploads).set({ status: "failed", error: message }).where(eq(uploads.id, upload.id));
    await db.update(videoJobs).set({ status: "ready", stage: "Video ready · background upload failed", error: message, updatedAt: new Date() }).where(eq(videoJobs.id, jobId));
    await addActivity(`Background upload failed: ${message}`, "error", jobId);
    throw error;
  }
}
