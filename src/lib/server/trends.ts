import "server-only";
import { db } from "@/db";
import { trendingTopics } from "@/db/schema";
import { YOUTUBE_TRENDING_URL } from "@/lib/constants";
import { PRACTICE_TOPICS } from "@/lib/practice-topics";
import { asc, eq } from "drizzle-orm";

interface YouTubeTrendResponse {
  items?: Array<{
    id: string;
    snippet: {
      title: string;
      channelTitle: string;
      description: string;
      publishedAt: string;
      thumbnails?: Record<string, { url: string }>;
    };
    statistics?: { viewCount?: string; likeCount?: string; commentCount?: string };
  }>;
  error?: { message?: string };
}

export async function ensurePracticeTopics() {
  const existing = await db.select({ id: trendingTopics.id }).from(trendingTopics).limit(1);
  if (existing.length) return;
  const base = Date.parse("2026-01-15T10:00:00.000Z");
  await db.insert(trendingTopics).values(
    PRACTICE_TOPICS.map((topic, index) => ({
      externalId: topic.externalId,
      title: topic.title,
      channelTitle: topic.channelTitle,
      viewCount: topic.viewCount,
      likeCount: topic.likeCount,
      commentCount: topic.commentCount,
      description: topic.description,
      publishedAt: new Date(base - topic.hoursAgo * 3_600_000),
      rank: index + 1,
      source: "practice",
      thumbnailUrl: null,
    })),
  ).onConflictDoNothing();
}

export async function refreshTrends() {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) {
    await ensurePracticeTopics();
    return {
      mode: "practice" as const,
      message: "Practice feed — add YOUTUBE_API_KEY to fetch live Indian tech trends.",
    };
  }

  const params = new URLSearchParams({
    part: "snippet,statistics",
    chart: "mostPopular",
    regionCode: "IN",
    videoCategoryId: "28",
    maxResults: "10",
    key,
  });
  const response = await fetch(`${YOUTUBE_TRENDING_URL}?${params}`, { cache: "no-store" });
  const payload = (await response.json()) as YouTubeTrendResponse;
  if (!response.ok) throw new Error(payload.error?.message || `YouTube Data API returned ${response.status}`);
  if (!payload.items?.length) throw new Error("YouTube returned no videos for IN / Science & Technology.");

  await db.delete(trendingTopics).where(eq(trendingTopics.source, "youtube"));
  for (const [index, item] of payload.items.entries()) {
    const values = {
      externalId: item.id,
      title: item.snippet.title,
      channelTitle: item.snippet.channelTitle,
      description: item.snippet.description || "Live trending Science & Technology video from YouTube India.",
      publishedAt: new Date(item.snippet.publishedAt),
      thumbnailUrl: item.snippet.thumbnails?.high?.url || item.snippet.thumbnails?.medium?.url || null,
      viewCount: Number(item.statistics?.viewCount || 0),
      likeCount: Number(item.statistics?.likeCount || 0),
      commentCount: Number(item.statistics?.commentCount || 0),
      rank: index + 1,
      source: "youtube",
      fetchedAt: new Date(),
    };
    await db.insert(trendingTopics).values(values).onConflictDoUpdate({
      target: trendingTopics.externalId,
      set: values,
    });
  }
  return { mode: "youtube" as const, message: `Updated ${payload.items.length} live videos from YouTube India.` };
}

export async function listTrends() {
  await ensurePracticeTopics();
  const rows = await db.select().from(trendingTopics).orderBy(asc(trendingTopics.rank));
  const live = rows.filter((row) => row.source === "youtube");
  const useLive = Boolean(process.env.YOUTUBE_API_KEY) && live.length > 0;
  return (useLive ? live : rows.filter((row) => row.source === "practice")).slice(0, 10);
}
