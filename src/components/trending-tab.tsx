"use client";

import type { GenerationProvider, TrendingTopic } from "@/lib/domain";
import { buildPrompt, formatViews } from "@/lib/domain";
import { Modal, Spinner } from "@/components/ui";
import { AnimatePresence, motion } from "motion/react";
import { ArrowDownUp, ArrowUpRight, BarChart3, Check, ChevronRight, Clock3, Cloud, Eye, FilePlus2, MessageCircle, Radio, RefreshCw, Search, Sparkles, Wand2 } from "lucide-react";
import { useMemo, useState } from "react";

export interface CreateJobInput {
  topic: string;
  topicExternalId?: string;
  language: string;
  duration: number;
  provider: GenerationProvider;
  autoUpload: boolean;
  quality: "draft" | "standard";
}

export function TrendingTab({ topics, live, refreshing, onRefresh, onUse, onCustom }: {
  topics: TrendingTopic[];
  live: boolean;
  refreshing: boolean;
  onRefresh: () => void;
  onUse: (topic: TrendingTopic) => void;
  onCustom: () => void;
}) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"rank" | "views" | "velocity">("rank");
  const filtered = useMemo(() => {
    const normalized = query.toLowerCase();
    return topics.filter((topic) => `${topic.title} ${topic.channelTitle}`.toLowerCase().includes(normalized)).sort((a, b) => {
      if (sort === "views") return b.viewCount - a.viewCount;
      if (sort === "velocity") {
        const velocity = (topic: TrendingTopic) => topic.viewCount / Math.max(1, (Date.now() - new Date(topic.publishedAt).getTime()) / 3_600_000);
        return velocity(b) - velocity(a);
      }
      return a.rank - b.rank;
    });
  }, [topics, query, sort]);
  const totalViews = topics.reduce((sum, topic) => sum + topic.viewCount, 0);

  return <div>
    <div className="flex flex-col justify-between gap-5 border-b hairline pb-7 md:flex-row md:items-end">
      <div><div className="mb-3 flex items-center gap-2"><span className={`pill ${live ? "pill-acid" : ""}`}><Radio size={11} />{live ? "LIVE YOUTUBE DATA" : "PRACTICE FEED"}</span><span className="eyebrow text-muted">TOP 10 / SCIENCE & TECH</span></div><h2 className="display m-0 text-4xl sm:text-5xl">Trending radar<span className="text-[#c9ff4a]">.</span></h2><p className="mb-0 mt-3 max-w-xl text-[13px] leading-6 text-muted">The most popular technology signals in India, ranked by YouTube. Turn any signal into a production brief.</p></div>
      <div className="flex flex-wrap gap-2"><button onClick={onCustom} className="btn-secondary"><FilePlus2 size={14} /> Custom brief</button><button onClick={onRefresh} disabled={refreshing} className="btn-primary">{refreshing ? <Spinner /> : <RefreshCw size={14} />} {live ? "Refresh live" : "Check connection"}</button></div>
    </div>

    {!live && <div className="mt-5 flex flex-col gap-2 rounded-2xl border border-[#f5d76e]/15 bg-[#f5d76e]/[0.035] p-4 text-[12px] leading-5 text-[#b9b294] sm:flex-row sm:items-center sm:justify-between"><span><strong className="text-[#e4d792]">Sample snapshot, not live trends.</strong> Views and channels below are practice data for testing the complete workflow.</span><a href="/android#environment" className="flex items-center gap-1 font-semibold text-[#e4d792] hover:underline">Connect API key <ArrowUpRight size={12} /></a></div>}

    <div className="mt-6 grid gap-3 sm:grid-cols-3">
      <div className="panel rounded-2xl p-4"><span className="eyebrow text-muted">COMBINED REACH</span><p className="m-0 mt-2 font-mono text-2xl">{formatViews(totalViews)}</p><span className="mt-1 block text-[10px] text-muted">{live ? "views across live results" : "practice views across results"}</span></div>
      <div className="panel rounded-2xl p-4"><span className="eyebrow text-muted">REGION / VERTICAL</span><p className="m-0 mt-2 font-mono text-2xl">IN <span className="text-[#526057]">/</span> 28</p><span className="mt-1 block text-[10px] text-muted">India · Science & Technology</span></div>
      <div className="panel rounded-2xl p-4"><span className="eyebrow text-muted">LAST SNAPSHOT</span><p className="m-0 mt-2 font-mono text-lg">{topics[0] ? new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(topics[0].fetchedAt)) : "—"}</p><span className="mt-1 block text-[10px] text-muted">Refresh anytime via Data API v3</span></div>
    </div>

    <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <label className="relative block max-w-md flex-1"><Search size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" /><input className="field !rounded-full !pl-11" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search topics or channels" aria-label="Search trending topics" /></label>
      <label className="flex items-center gap-2 text-[11px] text-muted"><ArrowDownUp size={13} /> Sort <select className="field !w-auto !rounded-full !py-2" value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}><option value="rank">YouTube rank</option><option value="views">Total views</option><option value="velocity">Views velocity</option></select></label>
    </div>

    <motion.div layout className="mt-4 overflow-hidden rounded-2xl border hairline">
      <AnimatePresence initial={false} mode="popLayout">
        {filtered.map((topic, index) => {
          const ageDays = Math.max(1 / 24, (Date.now() - new Date(topic.publishedAt).getTime()) / 86_400_000);
          const velocity = topic.viewCount / ageDays;
          return <motion.article layout key={topic.externalId} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: .98 }} transition={{ delay: Math.min(index * .035, .25) }} className="trend-row group grid gap-4 border-b hairline bg-[#0c100e] p-4 last:border-0 sm:p-5 lg:grid-cols-[46px_104px_minmax(0,1fr)_160px_148px] lg:items-center">
            <div className="rank-number font-mono text-xl text-[#536057] transition-colors">{String(topic.rank).padStart(2, "0")}</div>
            <div className="relative hidden h-[66px] overflow-hidden rounded-xl border hairline bg-gradient-to-br from-[#1b251d] to-[#0b100c] sm:block">
              {topic.thumbnailUrl ? <div className="absolute inset-0 bg-cover bg-center transition duration-500 group-hover:scale-105" style={{ backgroundImage: `url("${topic.thumbnailUrl}")` }} /> : <div className="grid-bg absolute inset-0 opacity-60"><BarChart3 className="absolute bottom-3 right-3 text-[#c9ff4a]/60" size={24} /></div>}
              <span className="absolute left-2 top-2 rounded bg-black/65 px-1.5 py-1 font-mono text-[8px] text-white/80">TECH</span>
            </div>
            <div className="min-w-0"><div className="mb-2 flex items-center gap-2 lg:hidden"><span className="pill">{topic.channelTitle}</span></div><h3 className="m-0 max-w-2xl text-[14px] font-medium leading-[1.45] text-[#e6ece6]">{topic.title}</h3><p className="mb-0 mt-2 truncate text-[11px] text-muted">{topic.channelTitle}<span className="mx-2 text-[#3e4941]">·</span>{new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(new Date(topic.publishedAt))}</p></div>
            <div className="flex gap-6 lg:block"><div><span className="eyebrow flex items-center gap-1.5 text-muted"><Eye size={11} /> VIEWS</span><p className="m-0 mt-1.5 font-mono text-[15px]">{formatViews(topic.viewCount)}</p></div><div className="lg:mt-2"><span className="text-[10px] text-[#66736a]">{formatViews(velocity)} / day</span></div></div>
            <button onClick={() => onUse(topic)} className="btn-secondary w-full !rounded-xl group-hover:border-[#c9ff4a]/40 group-hover:text-[#c9ff4a] lg:w-auto">Use this topic <ChevronRight size={14} /></button>
          </motion.article>;
        })}
      </AnimatePresence>
      {!filtered.length && <div className="p-12 text-center text-sm text-muted">No signals match “{query}”. Try a broader search.</div>}
    </motion.div>
    <div className="mt-5 flex items-start gap-2 text-[10px] leading-5 text-[#5f6b62]"><Clock3 size={12} className="mt-0.5 flex-none" /> Views/day is derived from the current view count divided by video age; it is not a historical YouTube Analytics series.</div>
  </div>;
}

export function TopicComposer({ open, topic, cloudConfigured, onClose, onCreate }: {
  open: boolean;
  topic: TrendingTopic | null;
  cloudConfigured: boolean;
  onClose: () => void;
  onCreate: (input: CreateJobInput) => Promise<boolean>;
}) {
  const [customTopic, setCustomTopic] = useState("");
  const [language, setLanguage] = useState("Hinglish");
  const [duration, setDuration] = useState(60);
  const [provider, setProvider] = useState<GenerationProvider>("local");
  const [autoUpload, setAutoUpload] = useState(true);
  const [quality, setQuality] = useState<"draft" | "standard">("standard");
  const [busy, setBusy] = useState(false);
  const actualTopic = topic?.title || customTopic.trim();
  const prompt = buildPrompt(actualTopic || "[topic]", language, duration);
  const submit = async () => {
    if (!actualTopic) return;
    setBusy(true);
    const created = await onCreate({ topic: actualTopic, topicExternalId: topic?.externalId, language, duration, provider, autoUpload, quality });
    setBusy(false);
    if (created) { setCustomTopic(""); onClose(); }
  };
  return <Modal open={open} onClose={onClose} label="Create video job" wide>
    <div className="grid md:grid-cols-[1fr_.9fr]">
      <div className="p-6 sm:p-8">
        <span className="eyebrow text-[#c9ff4a]">NEW PRODUCTION JOB</span><h2 className="display mb-0 mt-3 pr-8 text-4xl">Shape the brief.</h2><p className="mt-3 text-[12px] leading-5 text-muted">One topic becomes a script, a vertical video and upload-ready metadata.</p>
        <div className="mt-7">
          <label className="field-label" htmlFor="topic">TOPIC</label>
          {topic ? <div className="rounded-xl border border-[#c9ff4a]/20 bg-[#c9ff4a]/[0.035] p-4 text-[13px] leading-5">{topic.title}<span className="mt-2 block text-[10px] text-muted">From {topic.channelTitle} · trend #{topic.rank}</span></div> : <textarea id="topic" className="field min-h-24 resize-none" placeholder="e.g. How India’s digital public infrastructure works" value={customTopic} onChange={(event) => setCustomTopic(event.target.value)} />}
        </div>
        <div className="mt-5 grid grid-cols-2 gap-4"><label><span className="field-label">NARRATION LANGUAGE</span><select className="field" value={language} onChange={(event) => setLanguage(event.target.value)}><option>Hinglish</option><option>Hindi</option><option>English</option></select></label><label><span className="field-label">DURATION</span><select className="field" value={duration} onChange={(event) => setDuration(Number(event.target.value))}><option value={15}>15 seconds</option><option value={30}>30 seconds</option><option value={60}>60 seconds</option></select></label></div>
        <div className="mt-6"><span className="field-label">GENERATION ROUTE</span><div className="grid gap-2">
          {([
            { id: "local", icon: Wand2, title: "Local Motion Studio", detail: "Real H.264 renderer · silent, captioned fallback" },
            { id: "hyv", icon: MessageCircle, title: "Hyv via WhatsApp", detail: "Manual deep-link handoff · attach returned video" },
            { id: "cloud", icon: Cloud, title: "WhatsApp Business bot", detail: cloudConfigured ? "Cloud API dispatch + signed media webhook" : "Requires Cloud API environment variables" },
          ] as const).map((option) => <button key={option.id} disabled={option.id === "cloud" && !cloudConfigured} onClick={() => setProvider(option.id)} className={`flex items-center gap-3 rounded-xl border p-3 text-left transition disabled:opacity-40 ${provider === option.id ? "border-[#c9ff4a]/45 bg-[#c9ff4a]/[0.05]" : "hairline bg-[#0b0f0d] hover:bg-white/[0.025]"}`}><option.icon size={17} className={provider === option.id ? "text-[#c9ff4a]" : "text-muted"} /><span className="flex-1"><strong className="block text-[12px] font-medium">{option.title}</strong><span className="mt-1 block text-[10px] text-muted">{option.detail}</span></span><span className={`grid size-4 place-items-center rounded-full border ${provider === option.id ? "border-[#c9ff4a] bg-[#c9ff4a] text-black" : "border-[#3b453e]"}`}>{provider === option.id && <Check size={10} />}</span></button>)}
        </div></div>
      </div>
      <div className="border-t hairline bg-[#090d0b] p-6 sm:p-8 md:border-l md:border-t-0">
        <span className="eyebrow text-muted">PROMPT TEMPLATE</span><div className="mt-3 rounded-xl border hairline bg-[#101512] p-4 font-mono text-[11px] leading-6 text-[#bbc6be]">{prompt}</div>
        <p className="mb-0 mt-3 text-[10px] leading-5 text-muted">This exact prompt is sent to the selected generation route. Hyv is an external invite-only agent; no direct Hyv API is claimed.</p>
        {provider === "local" && <label className="mt-6 block"><span className="field-label">RENDER QUALITY</span><select className="field" value={quality} onChange={(event) => setQuality(event.target.value as typeof quality)}><option value="standard">Standard · 720 × 1280 · 24 fps</option><option value="draft">Battery saver · 540 × 960 · 15 fps</option></select></label>}
        <div className="mt-6 flex items-center justify-between gap-4 rounded-xl border hairline p-4"><div><span className="text-[12px] font-medium">Auto-upload when ready</span><p className="m-0 mt-1 text-[10px] leading-4 text-muted">Generate metadata and upload after render.</p></div><button role="switch" aria-checked={autoUpload} data-on={autoUpload} onClick={() => setAutoUpload(!autoUpload)} className="switch" /></div>
        <div className="mt-6 space-y-3 border-t hairline pt-5">{["Topic stored with source reference", "Six-scene script generated", "Status persisted across reloads"].map((text) => <div key={text} className="flex items-center gap-2 text-[11px] text-[#9aa69e]"><Check size={12} className="text-[#c9ff4a]" />{text}</div>)}</div>
        <button disabled={!actualTopic || busy} onClick={submit} className="btn-primary mt-7 w-full !rounded-xl !py-3.5">{busy ? <Spinner /> : <Sparkles size={15} />}{busy ? "Writing production brief…" : provider === "local" ? "Generate video" : "Create handoff job"}</button>
      </div>
    </div>
  </Modal>;
}
