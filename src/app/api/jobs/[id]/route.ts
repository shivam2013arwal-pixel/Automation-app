import { db } from "@/db";
import { videoJobs } from "@/db/schema";
import { addActivity } from "@/lib/server/dashboard";
import { errorResponse } from "@/lib/server/http";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Context) {
  try {
    const { id } = await context.params;
    const body = await request.json() as Record<string, unknown>;
    const allowedStatuses = ["queued", "handoff", "processing", "ready", "failed", "uploading", "uploaded"];
    const values: Partial<typeof videoJobs.$inferInsert> = { updatedAt: new Date() };
    if (typeof body.stage === "string") values.stage = body.stage.slice(0, 300);
    if (typeof body.progress === "number") values.progress = Math.max(0, Math.min(100, Math.round(body.progress)));
    if (typeof body.status === "string" && allowedStatuses.includes(body.status)) values.status = body.status;
    if (typeof body.error === "string") values.error = body.error.slice(0, 1000);
    if (typeof body.providerMessageId === "string") values.providerMessageId = body.providerMessageId;
    if (typeof body.autoUpload === "boolean") values.autoUpload = body.autoUpload;
    const updated = await db.update(videoJobs).set(values).where(eq(videoJobs.id, id)).returning();
    if (!updated[0]) return NextResponse.json({ error: "Job not found." }, { status: 404 });
    if (values.status === "failed") await addActivity(`Pipeline stopped: ${updated[0].topic}`, "error", id);
    return NextResponse.json({ job: updated[0] });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(_request: Request, context: Context) {
  try {
    const { id } = await context.params;
    await db.delete(videoJobs).where(eq(videoJobs.id, id));
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
