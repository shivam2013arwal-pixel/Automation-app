"use client";

import type { VideoJob } from "@/lib/domain";
import { EmptyState, Spinner } from "@/components/ui";
import { AnimatePresence, motion } from "motion/react";
import { Ban, Check, ChevronRight, Clapperboard, Cloud, Download, ExternalLink, FileVideo, Film, LoaderCircle, MessageCircle, MoreHorizontal, Play, RefreshCw, Send, Square, Trash2, Upload, Wand2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const statusStyle: Record<string, string> = {
  queued: "pill-blue", handoff: "", processing: "pill-blue", ready: "pill-acid", failed: "pill-danger", uploading: "pill-blue", uploaded: "pill-acid",
};

export function VideoStatusTab({ jobs, renderingJobId, uploadingJobId, uploadProgress, onExplore, onRender, onCancel, onHandoff, onMarkSent, onAttach, onDelete, onUpload }: {
  jobs: VideoJob[];
  renderingJobId: string | null;
  uploadingJobId: string | null;
  uploadProgress: number;
  onExplore: () => void;
  onRender: (job: VideoJob) => void;
  onCancel: () => void;
  onHandoff: (job: VideoJob) => void;
  onMarkSent: (job: VideoJob) => void;
  onAttach: (job: VideoJob, file: File) => Promise<void>;
  onDelete: (job: VideoJob) => void;
  onUpload: (job: VideoJob) => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(jobs[0]?.id || null);
  const [showScript, setShowScript] = useState(false);
  const [attaching, setAttaching] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const selected = jobs.find((job) => job.id === selectedId) || jobs[0];
  useEffect(() => { if (renderingJobId) setSelectedId(renderingJobId); }, [renderingJobId]);
  useEffect(() => { if (selected && selected.id !== selectedId) setSelectedId(selected.id); }, [selected, selectedId]);

  if (!jobs.length) return <EmptyState icon={<Film size={22} />} title="Your production room is clear" copy="Choose one of the ten technology signals or write a custom brief. Every script, render and returned video will appear here." action={<button onClick={onExplore} className="btn-primary">Find a trending topic <ChevronRight size={14} /></button>} />;

  const attach = async (file?: File) => {
    if (!file || !selected) return;
    if (!file.type.startsWith("video/")) return;
    setAttaching(true);
    try { await onAttach(selected, file); } finally { setAttaching(false); if (fileRef.current) fileRef.current.value = ""; }
  };
  const isRendering = selected.id === renderingJobId;
  const isUploading = selected.id === uploadingJobId;
  const currentProgress = isUploading ? uploadProgress : selected.progress;
  const step = selected.status === "uploaded" ? 5 : selected.status === "uploading" ? 4 : selected.videoUrl ? 3 : selected.status === "failed" ? 2 : selected.status === "processing" || selected.status === "queued" ? 2 : 1;

  return <div>
    <div className="flex flex-col justify-between gap-4 border-b hairline pb-7 md:flex-row md:items-end"><div><span className="eyebrow text-[#c9ff4a]">PRODUCTION QUEUE / {String(jobs.length).padStart(2, "0")}</span><h2 className="display m-0 mt-3 text-4xl sm:text-5xl">Video status<span className="text-[#c9ff4a]">.</span></h2><p className="mb-0 mt-3 text-[13px] text-muted">Follow every brief from script to a downloadable, upload-ready cut.</p></div><button onClick={onExplore} className="btn-secondary self-start"><Wand2 size={14} /> New video</button></div>
    <div className="mt-6 grid overflow-hidden rounded-2xl border hairline lg:grid-cols-[340px_minmax(0,1fr)]">
      <aside className="max-h-[740px] overflow-y-auto border-b hairline bg-[#0a0e0c] lg:border-b-0 lg:border-r">
        <div className="border-b hairline px-5 py-4"><span className="eyebrow text-muted">RECENT JOBS</span></div>
        {jobs.map((job) => <button key={job.id} onClick={() => setSelectedId(job.id)} className={`relative block w-full border-b hairline p-5 text-left transition ${selected.id === job.id ? "bg-[#c9ff4a]/[0.045]" : "hover:bg-white/[0.02]"}`}>
          {selected.id === job.id && <motion.span layoutId="selected-job" className="absolute bottom-4 left-0 top-4 w-0.5 bg-[#c9ff4a]" />}
          <div className="flex items-center justify-between gap-2"><span className={`pill ${statusStyle[job.status]}`}>{job.status === "processing" && <LoaderCircle size={10} className="animate-spin" />}{job.status.toUpperCase()}</span><span className="font-mono text-[9px] text-[#58645b]">{new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short" }).format(new Date(job.createdAt))}</span></div>
          <h3 className="mb-0 mt-3 line-clamp-2 text-[12px] font-medium leading-[1.5]">{job.topic}</h3>
          <div className="mt-3 flex items-center justify-between text-[9px] uppercase tracking-wider text-muted"><span>{job.provider === "local" ? "Local Studio" : job.provider === "hyv" ? "Hyv / WhatsApp" : "WhatsApp Cloud"}</span><span>{job.duration}s · {job.language}</span></div>
          {["processing", "queued", "uploading"].includes(job.status) && <div className="progress-track mt-3 !h-[3px]"><div className="progress-fill" style={{ width: `${job.id === uploadingJobId ? uploadProgress : job.progress}%` }} /></div>}
        </button>)}
      </aside>

      <div className="min-w-0 bg-[#0d120f]">
        <AnimatePresence mode="wait">
          <motion.div key={selected.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: .25 }} className="p-5 sm:p-7">
            <div className="flex items-start justify-between gap-4"><div><div className="flex flex-wrap items-center gap-2"><span className={`pill ${statusStyle[selected.status]}`}>{selected.status.toUpperCase()}</span><span className="pill">{selected.script?.source === "gemini" ? "GEMINI SCRIPT" : "LOCAL EDITORIAL SCRIPT"}</span></div><h3 className="display mb-0 mt-4 max-w-2xl text-2xl leading-tight sm:text-3xl">{selected.topic}</h3><p className="mb-0 mt-2 font-mono text-[10px] text-muted">JOB {selected.id.slice(0, 8).toUpperCase()} / {selected.duration} SEC / {selected.language.toUpperCase()}</p></div><button onClick={() => onDelete(selected)} className="icon-btn flex-none hover:!text-[#ff8f78]" title="Delete job" aria-label="Delete video job"><Trash2 size={15} /></button></div>

            <div className="mt-7 grid gap-6 xl:grid-cols-[minmax(250px,.8fr)_minmax(280px,1.2fr)]">
              <div>
                <div className="relative mx-auto aspect-[9/16] max-h-[480px] overflow-hidden rounded-[22px] border hairline bg-[#070a08]">
                  {selected.videoUrl ? <video key={selected.videoUrl} src={selected.videoUrl} controls playsInline className="h-full w-full object-contain" poster="" /> : <div className="grid-bg relative flex h-full flex-col items-center justify-center overflow-hidden p-7 text-center">
                    <div className="pulse-ring absolute left-1/2 top-1/2 size-60 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#c9ff4a]/20" />
                    <div className="relative m-auto"><span className={`mx-auto grid size-14 place-items-center rounded-2xl border ${selected.status === "failed" ? "border-[#ff8f78]/25 text-[#ff8f78]" : "border-[#c9ff4a]/20 bg-[#c9ff4a]/5 text-[#c9ff4a]"}`}>{selected.status === "failed" ? <Ban size={23} /> : selected.provider === "hyv" ? <MessageCircle size={23} /> : selected.provider === "cloud" ? <Cloud size={23} /> : <Clapperboard size={23} />}</span><p className="mb-0 mt-5 text-[13px] font-medium">{selected.stage}</p><p className="mx-auto mt-2 max-w-[240px] text-[10px] leading-5 text-muted">{selected.status === "handoff" ? "Your prompt is ready. Nothing is marked processing until you confirm or dispatch it." : selected.status === "processing" && selected.provider !== "local" ? "Waiting for a real returned video. Attach it below if you received it outside the webhook." : selected.status === "queued" ? "The script is ready. Start the renderer when you are ready to encode the video." : selected.error || "Your video preview will appear here when the file is saved."}</p></div>
                    {["processing", "queued", "uploading"].includes(selected.status) && <div className="absolute bottom-8 left-7 right-7"><div className="mb-2 flex justify-between font-mono text-[9px] text-muted"><span>{isUploading ? "UPLOAD BYTES" : "JOB PROGRESS"}</span><span>{currentProgress}%</span></div><div className="progress-track"><div className="progress-fill" style={{ width: `${currentProgress}%` }} /></div></div>}
                  </div>}
                </div>
                {selected.videoUrl && <div className="mt-3 flex gap-2"><a href={selected.videoUrl} download={`auto-video-pilot-${selected.id.slice(0, 8)}.${selected.mimeType?.includes("webm") ? "webm" : "mp4"}`} className="btn-secondary flex-1 !rounded-xl"><Download size={14} /> Download</a>{selected.status !== "uploaded" && <button onClick={() => onUpload(selected)} disabled={isUploading} className="btn-primary flex-[1.4] !rounded-xl">{isUploading ? <Spinner /> : <Upload size={14} />}{isUploading ? `${uploadProgress}% uploaded` : "Upload to YouTube"}</button>}</div>}
              </div>

              <div className="min-w-0">
                <div className="rounded-2xl border hairline bg-[#0a0e0c] p-5"><div className="mb-5 flex items-center justify-between"><span className="eyebrow text-muted">PIPELINE CHECKPOINTS</span><span className="font-mono text-[10px] text-[#c9ff4a]">{step}/5</span></div><div className="space-y-0">{["Brief received", "Script written", "Video rendered", "Metadata prepared", "YouTube upload"].map((label, index) => { const done = index < step; const active = index === step; return <div key={label} className="relative flex gap-3 pb-5 last:pb-0">{index < 4 && <span className={`absolute left-[11px] top-6 h-[calc(100%-16px)] w-px ${index < step - 1 ? "bg-[#c9ff4a]/50" : "bg-[#29322c]"}`} />}<span className={`relative z-10 grid size-[23px] flex-none place-items-center rounded-full border ${done ? "border-[#c9ff4a] bg-[#c9ff4a] text-black" : active ? "border-[#c9ff4a]/50 bg-[#c9ff4a]/10 text-[#c9ff4a]" : "border-[#344037] text-[#536057]"}`}>{done ? <Check size={11} /> : <span className="size-1 rounded-full bg-current" />}</span><div><p className={`m-0 text-[12px] ${done || active ? "text-[#dbe4dc]" : "text-[#59655c]"}`}>{label}</p>{active && <p className="m-0 mt-1 text-[10px] text-muted">{selected.stage}</p>}</div></div>;})}</div></div>

                <div className="mt-4 flex flex-wrap gap-2">
                  {selected.provider === "local" && ["queued", "failed"].includes(selected.status) && <button onClick={() => onRender(selected)} disabled={Boolean(renderingJobId)} className="btn-primary !rounded-xl">{isRendering ? <Spinner /> : <Play size={14} />}{selected.status === "failed" ? "Retry local render" : "Start local render"}</button>}
                  {isRendering && <button onClick={onCancel} className="btn-secondary !rounded-xl !text-[#ff8f78]"><Square size={12} /> Cancel render</button>}
                  {selected.provider !== "local" && selected.status === "handoff" && <button onClick={() => onHandoff(selected)} className="btn-primary !rounded-xl"><Send size={14} />{selected.provider === "hyv" ? "Open WhatsApp" : "Dispatch via Cloud API"}</button>}
                  {selected.provider === "hyv" && selected.status === "handoff" && <button onClick={() => onMarkSent(selected)} className="btn-secondary !rounded-xl"><Check size={14} /> I sent the prompt</button>}
                  {selected.provider !== "local" && ["handoff", "processing", "failed"].includes(selected.status) && <><input ref={fileRef} type="file" accept="video/mp4,video/webm,video/quicktime" className="hidden" onChange={(event) => attach(event.target.files?.[0])} /><button disabled={attaching} onClick={() => fileRef.current?.click()} className="btn-secondary !rounded-xl">{attaching ? <Spinner /> : <FileVideo size={14} />} Attach returned video</button></>}
                  {!selected.videoUrl && selected.provider !== "local" && <span className="flex items-center gap-1.5 px-1 text-[10px] text-muted"><MoreHorizontal size={12} /> No simulated completion timer</span>}
                </div>
                {selected.error && <div className="mt-4 rounded-xl border border-[#ff8f78]/20 bg-[#ff8f78]/5 p-3 text-[11px] leading-5 text-[#e2a494]">{selected.error}</div>}

                <button onClick={() => setShowScript(!showScript)} className="mt-5 flex w-full items-center justify-between border-t hairline pt-5 text-left"><span><span className="eyebrow text-muted">SIX-SCENE STORYBOARD</span><span className="mt-1 block text-[11px] text-[#c3cdc5]">{selected.script?.title || "Script unavailable"}</span></span><ChevronRight size={15} className={`text-muted transition ${showScript ? "rotate-90" : ""}`} /></button>
                <AnimatePresence initial={false}>{showScript && selected.script && <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden"><div className="mt-4 space-y-2">{selected.script.scenes.map((scene, index) => <div key={`${index}-${scene.heading}`} className="rounded-xl border hairline p-3"><div className="flex items-center gap-2"><span className="font-mono text-[9px]" style={{ color: scene.accent }}>0{index + 1}</span><strong className="text-[11px] font-medium">{scene.heading}</strong><span className="ml-auto font-mono text-[8px] uppercase text-muted">{scene.visual}</span></div><p className="mb-0 mt-2 text-[10px] leading-5 text-muted">{scene.narration}</p></div>)}</div></motion.div>}</AnimatePresence>
              </div>
            </div>
            <div className="mt-6 border-t hairline pt-4"><span className="eyebrow text-muted">SOURCE PROMPT</span><p className="mb-0 mt-2 font-mono text-[10px] leading-5 text-[#78847b]">{selected.prompt}</p></div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
    {selected.metadata && <div className="mt-4 flex items-center gap-2 text-[10px] text-muted"><Check size={12} className="text-[#c9ff4a]" /> Metadata draft ready: {selected.metadata.title}</div>}
  </div>;
}
