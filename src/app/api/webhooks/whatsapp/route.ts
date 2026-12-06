import { db } from "@/db";
import { videoJobs } from "@/db/schema";
import { errorResponse } from "@/lib/server/http";
import { saveJobMedia } from "@/lib/server/media";
import { and, desc, eq } from "drizzle-orm";
import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse, after } from "next/server";
import { publishJobInBackground } from "@/lib/server/publisher";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams;
  if (query.get("hub.mode") === "subscribe" && query.get("hub.verify_token") === process.env.WHATSAPP_VERIFY_TOKEN) return new NextResponse(query.get("hub.challenge") || "", { status: 200 });
  return new NextResponse("Forbidden", { status: 403 });
}

function validSignature(raw: string, signature: string | null) {
  const secret = process.env.WHATSAPP_APP_SECRET;
  if (!secret) return true;
  if (!signature) return false;
  const expected = `sha256=${createHmac("sha256", secret).update(raw).digest("hex")}`;
  return signature.length === expected.length && timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}

interface WhatsAppWebhook {
  entry?: Array<{ changes?: Array<{ value?: { messages?: Array<{ id: string; type: string; context?: { id?: string }; video?: { id: string; mime_type?: string } }> } }> }>;
}

export async function POST(request: Request) {
  try {
    const raw = await request.text();
    if (!validSignature(raw, request.headers.get("x-hub-signature-256"))) return new NextResponse("Invalid signature", { status: 401 });
    const payload = JSON.parse(raw) as WhatsAppWebhook;
    const message = payload.entry?.flatMap((entry) => entry.changes || []).flatMap((change) => change.value?.messages || []).find((item) => item.type === "video" && item.video?.id);
    if (!message?.video) return NextResponse.json({ received: true, action: "ignored" });
    const repliedTo = message.context?.id;
    const job = repliedTo
      ? (await db.select().from(videoJobs).where(and(eq(videoJobs.providerMessageId, repliedTo), eq(videoJobs.status, "processing"))).limit(1))[0]
      : (await db.select().from(videoJobs).where(and(eq(videoJobs.provider, "cloud"), eq(videoJobs.status, "processing"))).orderBy(desc(videoJobs.createdAt)).limit(1))[0];
    if (!job) return NextResponse.json({ received: true, action: "no_waiting_job" });
    const token = process.env.WHATSAPP_ACCESS_TOKEN;
    if (!token) throw new Error("WHATSAPP_ACCESS_TOKEN is required to retrieve media.");
    const version = process.env.WHATSAPP_API_VERSION || "v22.0";
    const mediaResponse = await fetch(`https://graph.facebook.com/${version}/${message.video.id}`, { headers: { Authorization: `Bearer ${token}` } });
    const media = await mediaResponse.json() as { url?: string; mime_type?: string; error?: { message?: string } };
    if (!mediaResponse.ok || !media.url) throw new Error(media.error?.message || "Could not resolve WhatsApp video media URL.");
    const videoResponse = await fetch(media.url, { headers: { Authorization: `Bearer ${token}` } });
    if (!videoResponse.ok) throw new Error("Could not download returned WhatsApp video.");
    const bytes = Buffer.from(await videoResponse.arrayBuffer());
    const saved = await saveJobMedia(job.id, bytes, media.mime_type || message.video.mime_type || "video/mp4");
    if (saved.autoUpload) {
      after(async () => {
        try { await publishJobInBackground(job.id); } catch { /* Failure is persisted on the job and upload record. */ }
      });
    }
    return NextResponse.json({ received: true, action: "video_ready", jobId: job.id, autoUpload: saved.autoUpload });
  } catch (error) {
    return errorResponse(error, 500);
  }
}
