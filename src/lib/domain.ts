export type TabId = "trending" | "videos" | "uploads" | "schedule";
export type JobStatus = "queued" | "handoff" | "processing" | "ready" | "failed" | "uploading" | "uploaded";
export type GenerationProvider = "local" | "hyv" | "cloud";

export interface TrendingTopic {
  id: string;
  externalId: string;
  title: string;
  channelTitle: string;
  viewCount: number;
  likeCount: number;
  commentCount: number;
  thumbnailUrl: string | null;
  description: string;
  publishedAt: string;
  rank: number;
  region: string;
  categoryId: string;
  source: "youtube" | "practice";
  fetchedAt: string;
}

export interface ScriptScene {
  heading: string;
  narration: string;
  caption: string;
  visual: "orbit" | "bars" | "chip" | "signal" | "stack" | "rocket";
  accent: string;
}

export interface VideoScript {
  title: string;
  hook: string;
  summary: string;
  scenes: ScriptScene[];
  source: "gemini" | "local";
}

export interface VideoMetadata {
  title: string;
  description: string;
  tags: string[];
  hashtags: string[];
  source: "gemini" | "local";
}

export interface VideoJob {
  id: string;
  topic: string;
  topicExternalId: string | null;
  language: string;
  duration: number;
  provider: GenerationProvider;
  prompt: string;
  status: JobStatus;
  stage: string;
  progress: number;
  script: VideoScript | null;
  videoUrl: string | null;
  mimeType: string | null;
  providerMessageId: string | null;
  error: string | null;
  autoUpload: boolean;
  createdAt: string;
  updatedAt: string;
  readyAt: string | null;
  metadata?: VideoMetadata | null;
}

export interface UploadRecord {
  id: string;
  jobId: string;
  topic?: string;
  title: string;
  description: string;
  tags: string[];
  hashtags: string[];
  youtubeVideoId: string | null;
  youtubeUrl: string | null;
  status: "draft" | "uploading" | "uploaded" | "failed";
  progress: number;
  fileName: string | null;
  fileSize: number | null;
  error: string | null;
  createdAt: string;
  completedAt: string | null;
}

export interface ScheduleSettings {
  id: string;
  enabled: boolean;
  time: string;
  timezone: string;
  frequency: "daily" | "weekdays";
  language: string;
  autoUpload: boolean;
  provider: GenerationProvider;
  nextRunAt: string | null;
  lastRunAt: string | null;
  lastStatus: string | null;
  lastMessage: string | null;
  updatedAt: string;
}

export interface ChannelConnection {
  connected: boolean;
  configured: boolean;
  channelId: string | null;
  channelTitle: string | null;
  channelThumbnail: string | null;
  expiresAt: string | null;
}

export interface ActivityItem {
  id: string;
  kind: string;
  message: string;
  jobId: string | null;
  createdAt: string;
}

export interface DashboardData {
  topics: TrendingTopic[];
  jobs: VideoJob[];
  uploads: UploadRecord[];
  schedule: ScheduleSettings;
  channel: ChannelConnection;
  activities: ActivityItem[];
  capabilities: {
    youtubeData: boolean;
    gemini: boolean;
    youtubeOAuth: boolean;
    whatsappCloud: boolean;
    hyvDeepLink: boolean;
  };
}

export function buildPrompt(topic: string, language = "Hinglish", duration = 60) {
  const spokenLanguage = language === "Hinglish" ? "Hindi/English" : language;
  return `Create a ${duration}-second tech explainer video about ${topic} in ${spokenLanguage}.`;
}

export function formatViews(value: number) {
  return new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 }).format(value);
}

export function formatBytes(value: number | null | undefined) {
  if (!value) return "—";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1);
  return `${(value / 1024 ** index).toFixed(index ? 1 : 0)} ${units[index]}`;
}
