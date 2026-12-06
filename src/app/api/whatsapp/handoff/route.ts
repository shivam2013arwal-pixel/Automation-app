import { db } from "@/db";
import { videoJobs } from "@/db/schema";
import { addActivity } from "@/lib/server/dashboard";
import { errorResponse } from "@/lib/server/http";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json() as { jobId?: string; recipient?: string };
    const job = (await db.select().from(videoJobs).where(eq(videoJobs.id, body.jobId || "")).limit(1))[0];
    if (!job) return NextResponse.json({ error: "Video job not found." }, { status: 404 });
    if (job.provider === "hyv") {
      const number = (process.env.HYV_WHATSAPP_NUMBER || "").replace(/\D/g, "");
      const deepLink = `https://wa.me/${number}?text=${encodeURIComponent(job.prompt)}`;
      await db.update(videoJobs).set({ status: "handoff", stage: "WhatsApp opened · confirm after sending", updatedAt: new Date() }).where(eq(videoJobs.id, job.id));
      return NextResponse.json({ deepLink, mode: "manual", note: "Hyv has no public API. Send the prepared message in WhatsApp, then attach the returned video here." });
    }
    const token = process.env.WHATSAPP_ACCESS_TOKEN;
    const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    const recipient = (body.recipient || process.env.WHATSAPP_RECIPIENT || "").replace(/\D/g, "");
    if (!token || !phoneNumberId || !recipient) throw new Error("Configure WHATSAPP_ACCESS_TOKEN, WHATSAPP_PHONE_NUMBER_ID and WHATSAPP_RECIPIENT.");
    const version = process.env.WHATSAPP_API_VERSION || "v22.0";
    const response = await fetch(`https://graph.facebook.com/${version}/${phoneNumberId}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", to: recipient, type: "text", text: { preview_url: false, body: job.prompt } }),
    });
    const payload = await response.json() as { messages?: Array<{ id: string }>; error?: { message?: string } };
    if (!response.ok) throw new Error(payload.error?.message || "WhatsApp Cloud API rejected the message.");
    const messageId = payload.messages?.[0]?.id || null;
    const updated = await db.update(videoJobs).set({ status: "processing", stage: "Prompt sent · waiting for returned video", progress: 18, providerMessageId: messageId, updatedAt: new Date() }).where(eq(videoJobs.id, job.id)).returning();
    await addActivity(`WhatsApp prompt dispatched: ${job.topic}`, "whatsapp", job.id);
    return NextResponse.json({ mode: "cloud", messageId, job: updated[0] });
  } catch (error) {
    return errorResponse(error);
  }
}
