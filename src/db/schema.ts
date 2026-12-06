import { bigint, boolean, integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const trendingTopics = pgTable("trending_topics", {
  id: uuid("id").primaryKey().defaultRandom(),
  externalId: text("external_id").notNull().unique(),
  title: text("title").notNull(),
  channelTitle: text("channel_title").notNull(),
  viewCount: bigint("view_count", { mode: "number" }).notNull().default(0),
  likeCount: bigint("like_count", { mode: "number" }).notNull().default(0),
  commentCount: bigint("comment_count", { mode: "number" }).notNull().default(0),
  thumbnailUrl: text("thumbnail_url"),
  description: text("description").notNull().default(""),
  publishedAt: timestamp("published_at", { withTimezone: true }).notNull(),
  rank: integer("rank").notNull().default(0),
  region: text("region").notNull().default("IN"),
  categoryId: text("category_id").notNull().default("28"),
  source: text("source").notNull().default("practice"),
  fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
});

export const videoJobs = pgTable("video_jobs", {
  id: uuid("id").primaryKey().defaultRandom(),
  topic: text("topic").notNull(),
  topicExternalId: text("topic_external_id"),
  language: text("language").notNull().default("Hinglish"),
  duration: integer("duration").notNull().default(60),
  provider: text("provider").notNull().default("local"),
  prompt: text("prompt").notNull(),
  status: text("status").notNull().default("queued"),
  stage: text("stage").notNull().default("Brief received"),
  progress: integer("progress").notNull().default(0),
  script: jsonb("script"),
  videoUrl: text("video_url"),
  mimeType: text("mime_type"),
  providerMessageId: text("provider_message_id"),
  error: text("error"),
  autoUpload: boolean("auto_upload").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  readyAt: timestamp("ready_at", { withTimezone: true }),
});

export const uploads = pgTable("uploads", {
  id: uuid("id").primaryKey().defaultRandom(),
  jobId: uuid("job_id").references(() => videoJobs.id, { onDelete: "cascade" }).notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  tags: jsonb("tags").$type<string[]>().notNull().default([]),
  hashtags: jsonb("hashtags").$type<string[]>().notNull().default([]),
  youtubeVideoId: text("youtube_video_id"),
  youtubeUrl: text("youtube_url"),
  status: text("status").notNull().default("draft"),
  progress: integer("progress").notNull().default(0),
  fileName: text("file_name"),
  fileSize: bigint("file_size", { mode: "number" }),
  error: text("error"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
});

export const schedules = pgTable("schedules", {
  id: text("id").primaryKey().default("default"),
  enabled: boolean("enabled").notNull().default(false),
  time: text("time").notNull().default("10:00"),
  timezone: text("timezone").notNull().default("Asia/Kolkata"),
  frequency: text("frequency").notNull().default("daily"),
  language: text("language").notNull().default("Hinglish"),
  autoUpload: boolean("auto_upload").notNull().default(true),
  provider: text("provider").notNull().default("local"),
  nextRunAt: timestamp("next_run_at", { withTimezone: true }),
  lastRunAt: timestamp("last_run_at", { withTimezone: true }),
  lastStatus: text("last_status"),
  lastMessage: text("last_message"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const connections = pgTable("connections", {
  id: text("id").primaryKey().default("youtube"),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  channelId: text("channel_id"),
  channelTitle: text("channel_title"),
  channelThumbnail: text("channel_thumbnail"),
  scope: text("scope"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const activities = pgTable("activities", {
  id: uuid("id").primaryKey().defaultRandom(),
  kind: text("kind").notNull().default("system"),
  message: text("message").notNull(),
  jobId: uuid("job_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
