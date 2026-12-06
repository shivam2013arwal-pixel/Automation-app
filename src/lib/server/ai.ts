import "server-only";
import { GEMINI_MODEL } from "@/lib/constants";
import type { ScriptScene, VideoMetadata, VideoScript } from "@/lib/domain";

const accents = ["#c8ff47", "#68e1fd", "#a88bfa", "#ff8b67", "#f5d76e", "#75f0bc"];
const visuals: ScriptScene["visual"][] = ["orbit", "chip", "bars", "signal", "stack", "rocket"];

function topicKeywords(topic: string) {
  const ignored = new Set(["about", "after", "before", "explained", "from", "have", "into", "india", "that", "their", "this", "what", "when", "with", "your"]);
  return topic.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((word) => word.length > 2 && !ignored.has(word)).slice(0, 8);
}

export function localScript(topic: string, language: string): VideoScript {
  const short = topic.length > 68 ? `${topic.slice(0, 65)}…` : topic;
  const hinglish = language === "Hinglish";
  const lines = hinglish
    ? [
        `Aaj hum ${short} ko simple language mein decode karenge.`,
        "Pehle core idea samjho: system ke moving parts aur unka purpose.",
        "Ab data ka journey dekho — input se processing tak, phir final output.",
        "Engineering trade-offs important hain: speed, cost, scale aur reliability.",
        "India ke context mein adoption, infrastructure aur regulation saath chalte hain.",
        "Bottom line: hype se aage badho, real-world impact aur limitations compare karo.",
      ]
    : language === "Hindi"
      ? [
          `आज हम ${short} को सरल भाषा में समझेंगे।`,
          "पहले मूल अवधारणा देखें: सिस्टम के हिस्से और उनका काम।",
          "अब डेटा का सफर देखें — इनपुट से प्रोसेसिंग और अंतिम आउटपुट तक।",
          "गति, लागत, पैमाने और भरोसे के बीच संतुलन महत्वपूर्ण है।",
          "भारत में अपनाने, बुनियादी ढांचे और नियमों का अलग महत्व है।",
          "निष्कर्ष: अफवाह नहीं, वास्तविक उपयोग और सीमाओं की तुलना करें।",
        ]
      : [
          `Today we are decoding ${short}, without the jargon.`,
          "Start with the core idea: the moving parts and the job each one performs.",
          "Follow the data from input to processing and finally to a useful output.",
          "The engineering trade-off is a balance of speed, cost, scale and reliability.",
          "In India, adoption depends on infrastructure, affordability and regulation together.",
          "The bottom line: compare real-world impact and limitations, not just the hype.",
        ];
  const headings = hinglish
    ? ["60 second breakdown", "Core idea", "How it flows", "The trade-offs", "India angle", "Bottom line"]
    : language === "Hindi"
      ? ["60 सेकंड में", "मूल अवधारणा", "कैसे काम करता है", "संतुलन", "भारत का संदर्भ", "निष्कर्ष"]
      : ["The 60-second brief", "The core idea", "Follow the flow", "The trade-offs", "The India angle", "The bottom line"];
  const scenes = lines.map((narration, index) => ({
    heading: headings[index],
    narration,
    caption: narration,
    visual: visuals[index],
    accent: accents[index],
  }));
  return {
    title: short,
    hook: lines[0],
    summary: `A six-scene, caption-led explainer covering the mechanism, engineering compromises and Indian context of ${topic}.`,
    scenes,
    source: "local",
  };
}

export function localMetadata(topic: string, script?: VideoScript | null): VideoMetadata {
  const clean = topic.replace(/[|:].*$/, "").trim();
  const titleBase = clean.length > 76 ? `${clean.slice(0, 73)}...` : clean;
  const title = `${titleBase} in 60 Seconds`;
  const keywords = topicKeywords(topic);
  const tags = Array.from(new Set([...keywords, "technology explained", "tech news India", "60 second explainer", "Auto Video Pilot"])).slice(0, 14);
  const hashtags = ["#TechExplained", "#IndianTech", `#${(keywords[0] || "Technology").replace(/\s/g, "")}`];
  return {
    title: title.slice(0, 100),
    description: `${script?.hook || `A quick, clear explainer about ${topic}.`}\n\nIn this 60-second breakdown, we cover how it works, the technical trade-offs, and why it matters in India.\n\n${script?.summary || "Created as a concise educational technology brief."}\n\n${hashtags.join(" ")}\n\n#Shorts`,
    tags,
    hashtags,
    source: "local",
  };
}

function extractJson(text: string) {
  const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  return JSON.parse(cleaned) as unknown;
}

async function geminiJson(prompt: string) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${key}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.75, responseMimeType: "application/json" },
    }),
    signal: AbortSignal.timeout(45_000),
  });
  const payload = await response.json() as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>; error?: { message?: string } };
  if (!response.ok) throw new Error(payload.error?.message || `Gemini returned ${response.status}`);
  const text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("") || "";
  if (!text) throw new Error("Gemini returned an empty response.");
  return extractJson(text);
}

export async function generateScript(topic: string, language: string): Promise<{ script: VideoScript; warning?: string }> {
  if (!process.env.GEMINI_API_KEY) return { script: localScript(topic, language), warning: "Gemini is not configured; using the labeled editorial script engine." };
  try {
    const result = await geminiJson(`You are a rigorous Indian technology video writer. Write a factual 60-second vertical explainer about: "${topic}". Spoken language: ${language}. Do not invent statistics, dates or product claims. Return JSON with title, hook, summary, and exactly 6 scenes. Each scene needs heading (max 28 chars), narration (max 34 words), caption (max 24 words), visual (one of orbit, bars, chip, signal, stack, rocket), accent (hex color). Scenes should progress hook, mechanism, example, tradeoff, India context, takeaway.`);
    const candidate = result as Partial<VideoScript> | null;
    if (!candidate?.scenes || candidate.scenes.length !== 6) throw new Error("Gemini response did not contain six valid scenes.");
    const script: VideoScript = {
      title: String(candidate.title || topic),
      hook: String(candidate.hook || candidate.scenes[0].narration),
      summary: String(candidate.summary || `A concise explainer about ${topic}`),
      source: "gemini",
      scenes: candidate.scenes.map((scene, index) => ({
        heading: String(scene.heading || `Scene ${index + 1}`),
        narration: String(scene.narration || scene.caption || ""),
        caption: String(scene.caption || scene.narration || ""),
        visual: visuals.includes(scene.visual) ? scene.visual : visuals[index],
        accent: /^#[0-9a-f]{6}$/i.test(scene.accent) ? scene.accent : accents[index],
      })),
    };
    return { script };
  } catch (error) {
    return { script: localScript(topic, language), warning: `Gemini unavailable (${error instanceof Error ? error.message : "unknown error"}). Local editorial script used.` };
  }
}

export async function generateMetadata(topic: string, script: VideoScript | null): Promise<{ metadata: VideoMetadata; warning?: string }> {
  if (!process.env.GEMINI_API_KEY) return { metadata: localMetadata(topic, script), warning: "Gemini is not configured; metadata generated by the local rules engine." };
  try {
    const result = await geminiJson(`Create accurate YouTube metadata for a 60-second technology explainer. Topic: "${topic}". Script summary: "${script?.summary || topic}". Return JSON only: title (max 95 chars, specific, no clickbait), description (2 short paragraphs plus hashtags), tags (10-14 concise strings), hashtags (exactly 3 strings beginning #). Do not fabricate claims.`);
    const candidate = result as Partial<VideoMetadata> | null;
    if (!candidate?.title || !candidate.description || !Array.isArray(candidate.tags) || !Array.isArray(candidate.hashtags)) throw new Error("Gemini returned incomplete metadata.");
    return {
      metadata: {
        title: candidate.title.slice(0, 100),
        description: candidate.description,
        tags: candidate.tags.map(String).slice(0, 15),
        hashtags: candidate.hashtags.map(String).slice(0, 3),
        source: "gemini",
      },
    };
  } catch (error) {
    return { metadata: localMetadata(topic, script), warning: `Gemini metadata failed (${error instanceof Error ? error.message : "unknown error"}). Local metadata used.` };
  }
}
