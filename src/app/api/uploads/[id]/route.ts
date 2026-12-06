import { db } from "@/db";
import { uploads } from "@/db/schema";
import { errorResponse } from "@/lib/server/http";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Context) {
  try {
    const { id } = await context.params;
    const body = await request.json() as { progress?: number; title?: string; description?: string; tags?: string[] };
    const values: Partial<typeof uploads.$inferInsert> = {};
    if (typeof body.progress === "number") values.progress = Math.max(0, Math.min(99, Math.round(body.progress)));
    if (typeof body.title === "string" && body.title.trim()) values.title = body.title.trim().slice(0, 100);
    if (typeof body.description === "string") values.description = body.description.slice(0, 5000);
    if (Array.isArray(body.tags)) values.tags = body.tags.map(String).slice(0, 20);
    const updated = await db.update(uploads).set(values).where(eq(uploads.id, id)).returning();
    if (!updated[0]) return NextResponse.json({ error: "Upload not found." }, { status: 404 });
    return NextResponse.json({ upload: updated[0] });
  } catch (error) {
    return errorResponse(error);
  }
}
