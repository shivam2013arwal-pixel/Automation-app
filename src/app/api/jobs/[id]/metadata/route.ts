import { db } from "@/db";
import { uploads, videoJobs } from "@/db/schema";
import { generateMetadata } from "@/lib/server/ai";
import { addActivity } from "@/lib/server/dashboard";
import { errorResponse } from "@/lib/server/http";
import type { VideoScript } from "@/lib/domain";
import { and, desc, eq, ne } from "drizzle-orm";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: Context) {
  try {
    const { id } = await context.params;
    const job = (await db.select().from(videoJobs).where(eq(videoJobs.id, id)).limit(1))[0];
    if (!job) return NextResponse.json({ error: "Video job not found." }, { status: 404 });
    const { metadata, warning } = await generateMetadata(job.topic, job.script as VideoScript | null);
    const existing = (await db.select().from(uploads).where(and(eq(uploads.jobId, id), ne(uploads.status, "uploaded"))).orderBy(desc(uploads.createdAt)).limit(1))[0];
    const values = { title: metadata.title, description: metadata.description, tags: metadata.tags, hashtags: metadata.hashtags, status: "draft", progress: 0, error: null };
    const upload = existing
      ? (await db.update(uploads).set(values).where(eq(uploads.id, existing.id)).returning())[0]
      : (await db.insert(uploads).values({ ...values, jobId: id }).returning())[0];
    await addActivity(`YouTube metadata generated: ${metadata.title}`, "metadata", id);
    return NextResponse.json({ metadata, upload, warning });
  } catch (error) {
    return errorResponse(error);
  }
}
