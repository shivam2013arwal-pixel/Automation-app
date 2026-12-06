import { db } from "@/db";
import { connections } from "@/db/schema";
import { addActivity } from "@/lib/server/dashboard";
import { errorResponse } from "@/lib/server/http";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

export async function POST() {
  try {
    await db.delete(connections).where(eq(connections.id, "youtube"));
    await addActivity("YouTube channel disconnected.", "youtube");
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
