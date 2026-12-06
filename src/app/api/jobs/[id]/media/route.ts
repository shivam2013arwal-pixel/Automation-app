import { errorResponse } from "@/lib/server/http";
import { saveJobMedia } from "@/lib/server/media";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  try {
    const { id } = await context.params;
    const mimeType = request.headers.get("content-type")?.split(";")[0] || "video/mp4";
    if (!mimeType.startsWith("video/")) return NextResponse.json({ error: "Send a video file in the request body." }, { status: 415 });
    const bytes = Buffer.from(await request.arrayBuffer());
    const job = await saveJobMedia(id, bytes, mimeType);
    return NextResponse.json({ job });
  } catch (error) {
    return errorResponse(error);
  }
}
