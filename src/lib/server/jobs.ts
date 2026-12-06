import "server-only";
import { db } from "@/db";
import { videoJobs } from "@/db/schema";
import { buildPrompt, type GenerationProvider } from "@/lib/domain";
import { generateScript } from "@/lib/server/ai";
import { addActivity } from "@/lib/server/dashboard";

export async function createVideoJob(input: {
  topic: string;
  topicExternalId?: string | null;
  language?: string;
  duration?: number;
  provider?: GenerationProvider;
  autoUpload?: boolean;
  scheduled?: boolean;
}) {
  const topic = input.topic.trim().slice(0, 500);
  if (!topic) throw new Error("Choose a topic first.");
  const language = ["Hinglish", "Hindi", "English"].includes(input.language || "") ? input.language! : "Hinglish";
  const duration = [15, 30, 60].includes(input.duration || 60) ? input.duration! : 60;
  const provider: GenerationProvider = ["local", "hyv", "cloud"].includes(input.provider || "") ? input.provider! : "local";
  const prompt = buildPrompt(topic, language, duration);
  const { script, warning } = await generateScript(topic, language);
  const status = provider === "local" ? "queued" : "handoff";
  const stage = provider === "local" ? "Script ready · queued for local renderer" : provider === "hyv" ? "Waiting for WhatsApp handoff" : "Waiting for WhatsApp Cloud API dispatch";
  const inserted = await db.insert(videoJobs).values({
    topic,
    topicExternalId: input.topicExternalId || null,
    language,
    duration,
    provider,
    prompt,
    status,
    stage,
    progress: provider === "local" ? 8 : 4,
    script,
    autoUpload: input.autoUpload ?? false,
  }).returning();
  await addActivity(`${input.scheduled ? "Scheduled" : "New"} video job created: ${topic}`, "pipeline", inserted[0].id);
  return { job: inserted[0], warning };
}
