import { db } from "@/db";
import { uploads, videoJobs } from "@/db/schema";
import { errorResponse } from "@/lib/server/http";
import { getValidAccessToken } from "@/lib/server/youtube";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json() as { uploadId?: string; fileSize?: number; mimeType?: string; privacyStatus?: string };
    if (!body.uploadId || !body.fileSize) throw new Error("Upload draft and file size are required.");
    const upload = (await db.select().from(uploads).where(eq(uploads.id, body.uploadId)).limit(1))[0];
    if (!upload) return NextResponse.json({ error: "Upload draft not found." }, { status: 404 });
    const job = (await db.select().from(videoJobs).where(eq(videoJobs.id, upload.jobId)).limit(1))[0];
    if (!job?.videoUrl) throw new Error("Generate and save a video before uploading.");
    const accessToken = await getValidAccessToken();
    const privacyStatus = ["private", "unlisted", "public"].includes(body.privacyStatus || "") ? body.privacyStatus : "unlisted";
    const response = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json; charset=UTF-8",
        "X-Upload-Content-Length": String(body.fileSize),
        "X-Upload-Content-Type": body.mimeType || "video/mp4",
      },
      body: JSON.stringify({
        snippet: { title: upload.title, description: upload.description, tags: upload.tags, categoryId: "28", defaultLanguage: "en" },
        status: { privacyStatus, selfDeclaredMadeForKids: false, containsSyntheticMedia: true },
      }),
    });
    if (!response.ok) {
      const payload = await response.json() as { error?: { message?: string } };
      throw new Error(payload.error?.message || `YouTube could not create an upload session (${response.status}).`);
    }
    const uploadUrl = response.headers.get("location");
    if (!uploadUrl) throw new Error("YouTube did not return a resumable upload URL.");
    await db.update(uploads).set({ status: "uploading", progress: 0, fileSize: body.fileSize, error: null }).where(eq(uploads.id, upload.id));
    await db.update(videoJobs).set({ status: "uploading", stage: "Uploading to YouTube", progress: 0, updatedAt: new Date() }).where(eq(videoJobs.id, job.id));
    return NextResponse.json({ uploadUrl });
  } catch (error) {
    return errorResponse(error);
  }
}
