import { db } from "@/db";
import { connections } from "@/db/schema";
import { addActivity } from "@/lib/server/dashboard";
import { exchangeCode } from "@/lib/server/youtube";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const origin = process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin;
  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  const jar = await cookies();
  if (!code || !state || jar.get("avp_oauth_state")?.value !== state) return NextResponse.redirect(`${origin}/?youtube=error#workspace`);
  try {
    const redirectUri = `${origin}/api/youtube/callback`;
    const token = await exchangeCode(code, redirectUri);
    const channelResponse = await fetch("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", { headers: { Authorization: `Bearer ${token.access_token}` } });
    const channelPayload = await channelResponse.json() as { items?: Array<{ id: string; snippet: { title: string; thumbnails?: Record<string, { url: string }> } }> };
    const channel = channelPayload.items?.[0];
    if (!channel) throw new Error("The authorized Google account has no YouTube channel.");
    const values = {
      accessToken: token.access_token!,
      refreshToken: token.refresh_token || null,
      expiresAt: new Date(Date.now() + (token.expires_in || 3600) * 1000),
      channelId: channel.id,
      channelTitle: channel.snippet.title,
      channelThumbnail: channel.snippet.thumbnails?.default?.url || null,
      scope: token.scope || null,
      updatedAt: new Date(),
    };
    const existing = (await db.select().from(connections).where(eq(connections.id, "youtube")).limit(1))[0];
    if (existing) {
      await db.update(connections).set({ ...values, refreshToken: values.refreshToken || existing.refreshToken }).where(eq(connections.id, "youtube"));
    } else {
      await db.insert(connections).values({ id: "youtube", ...values });
    }
    jar.delete("avp_oauth_state");
    await addActivity(`YouTube channel connected: ${channel.snippet.title}`, "youtube");
    return NextResponse.redirect(`${origin}/?youtube=connected#workspace`);
  } catch (error) {
    await addActivity(`YouTube connection failed: ${error instanceof Error ? error.message : "Unknown error"}`, "error");
    return NextResponse.redirect(`${origin}/?youtube=error#workspace`);
  }
}
