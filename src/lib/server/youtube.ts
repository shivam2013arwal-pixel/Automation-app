import "server-only";
import { db } from "@/db";
import { connections } from "@/db/schema";
import { eq } from "drizzle-orm";

interface TokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string;
  error_description?: string;
  error?: string;
}

export function googleClientConfig() {
  const clientId = process.env.YOUTUBE_CLIENT_ID;
  const clientSecret = process.env.YOUTUBE_CLIENT_SECRET;
  if (!clientId || !clientSecret) throw new Error("Add YOUTUBE_CLIENT_ID and YOUTUBE_CLIENT_SECRET to enable OAuth.");
  return { clientId, clientSecret };
}

export async function exchangeCode(code: string, redirectUri: string) {
  const { clientId, clientSecret } = googleClientConfig();
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: clientId, client_secret: clientSecret, redirect_uri: redirectUri, grant_type: "authorization_code" }),
  });
  const token = await response.json() as TokenResponse;
  if (!response.ok || !token.access_token) throw new Error(token.error_description || token.error || "Google token exchange failed.");
  return token;
}

export async function getValidAccessToken() {
  const connection = (await db.select().from(connections).where(eq(connections.id, "youtube")).limit(1))[0];
  if (!connection?.accessToken) throw new Error("Connect your YouTube channel first.");
  if (connection.expiresAt && connection.expiresAt.getTime() > Date.now() + 60_000) return connection.accessToken;
  if (!connection.refreshToken) throw new Error("YouTube authorization expired. Reconnect your channel.");
  const { clientId, clientSecret } = googleClientConfig();
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, refresh_token: connection.refreshToken, grant_type: "refresh_token" }),
  });
  const token = await response.json() as TokenResponse;
  if (!response.ok || !token.access_token) throw new Error(token.error_description || "Could not refresh YouTube access. Reconnect your channel.");
  const expiresAt = new Date(Date.now() + (token.expires_in || 3600) * 1000);
  await db.update(connections).set({ accessToken: token.access_token, expiresAt, updatedAt: new Date() }).where(eq(connections.id, "youtube"));
  return token.access_token;
}
