import "server-only";
import { db } from "@/db";
import { activities, connections, uploads, videoJobs } from "@/db/schema";
import { capabilities } from "@/lib/constants";
import type { DashboardData, VideoMetadata } from "@/lib/domain";
import { ensureSchedule } from "@/lib/server/schedule";
import { listTrends } from "@/lib/server/trends";
import { desc, eq } from "drizzle-orm";

export async function getDashboardData(): Promise<DashboardData> {
  const [schedule, topics] = await Promise.all([ensureSchedule(), listTrends()]);
  const [jobs, uploadRows, connectionRows, activityRows] = await Promise.all([
    db.select().from(videoJobs).orderBy(desc(videoJobs.createdAt)).limit(50),
    db.select({ upload: uploads, topic: videoJobs.topic }).from(uploads).innerJoin(videoJobs, eq(uploads.jobId, videoJobs.id)).orderBy(desc(uploads.createdAt)).limit(50),
    db.select().from(connections).where(eq(connections.id, "youtube")).limit(1),
    db.select().from(activities).orderBy(desc(activities.createdAt)).limit(20),
  ]);
  const metadataByJob = new Map<string, VideoMetadata>();
  for (const row of uploadRows) {
    if (!metadataByJob.has(row.upload.jobId)) {
      metadataByJob.set(row.upload.jobId, {
        title: row.upload.title,
        description: row.upload.description,
        tags: row.upload.tags,
        hashtags: row.upload.hashtags,
        source: "local",
      });
    }
  }
  const connection = connectionRows[0];
  const data = {
    topics,
    jobs: jobs.map((job) => ({ ...job, metadata: metadataByJob.get(job.id) || null })),
    uploads: uploadRows.map((row) => ({ ...row.upload, topic: row.topic })),
    schedule,
    channel: {
      connected: Boolean(connection?.accessToken && connection.channelId),
      configured: capabilities().youtubeOAuth,
      channelId: connection?.channelId || null,
      channelTitle: connection?.channelTitle || null,
      channelThumbnail: connection?.channelThumbnail || null,
      expiresAt: connection?.expiresAt || null,
    },
    activities: activityRows,
    capabilities: capabilities(),
  };
  return JSON.parse(JSON.stringify(data)) as DashboardData;
}

export async function addActivity(message: string, kind = "system", jobId?: string) {
  await db.insert(activities).values({ message, kind, jobId: jobId || null });
}
