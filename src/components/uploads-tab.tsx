"use client";

import type { ChannelConnection, UploadRecord, VideoJob } from "@/lib/domain";
import { formatBytes } from "@/lib/domain";
import { EmptyState, Spinner } from "@/components/ui";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, Check, ChevronDown, CircleAlert, FileVideo2, History, Link2, MonitorPlay, Pencil, RefreshCw, Search, Tags, Upload } from "lucide-react";
import { useMemo, useState } from "react";

export function UploadsTab({ uploads, jobs, channel, uploadingJobId, uploadProgress, onConnect, onDisconnect, onUpload, onPublish, onSaveMetadata }: {
  uploads: UploadRecord[];
  jobs: VideoJob[];
  channel: ChannelConnection;
  uploadingJobId: string | null;
  uploadProgress: number;
  onConnect: () => void;
  onDisconnect: () => void;
  onUpload: (job: VideoJob) => void;
  onPublish: (upload: UploadRecord, privacy: string) => void;
  onSaveMetadata: (upload: UploadRecord, values: { title: string; description: string; tags: string[] }) => Promise<void>;
}) {
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ title: string; description: string; tags: string }>({ title: "", description: "", tags: "" });
  const [privacy, setPrivacy] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const readyJobs = jobs.filter((job) => job.videoUrl && !uploads.some((upload) => upload.jobId === job.id && upload.status === "uploaded"));
  const filtered = useMemo(() => uploads.filter((upload) => (filter === "all" || upload.status === filter) && `${upload.title} ${upload.topic || ""}`.toLowerCase().includes(query.toLowerCase())), [uploads, filter, query]);
  const published = uploads.filter((upload) => upload.status === "uploaded").length;

  const toggle = (upload: UploadRecord) => {
    if (expanded === upload.id) { setExpanded(null); return; }
    setExpanded(upload.id);
    setDraft({ title: upload.title, description: upload.description, tags: upload.tags.join(", ") });
  };
  const save = async (upload: UploadRecord) => {
    setSaving(true);
    try { await onSaveMetadata(upload, { title: draft.title, description: draft.description, tags: draft.tags.split(",").map((tag) => tag.trim()).filter(Boolean) }); } finally { setSaving(false); }
  };

  return <div>
    <div className="flex flex-col justify-between gap-5 border-b hairline pb-7 md:flex-row md:items-end"><div><span className="eyebrow text-[#c9ff4a]">DESTINATION / YOUTUBE</span><h2 className="display m-0 mt-3 text-4xl sm:text-5xl">Upload history<span className="text-[#c9ff4a]">.</span></h2><p className="mb-0 mt-3 text-[13px] text-muted">Review metadata, publish finished cuts and keep a verifiable record of every upload.</p></div><div className="flex items-center gap-3"><div className="text-right"><p className="m-0 font-mono text-xl">{String(published).padStart(2, "0")}</p><span className="eyebrow text-muted">PUBLISHED</span></div><div className="h-9 w-px bg-[#29312b]" /><div><p className="m-0 font-mono text-xl">{String(readyJobs.length).padStart(2, "0")}</p><span className="eyebrow text-muted">READY</span></div></div></div>

    <div className={`mt-6 flex flex-col gap-5 rounded-2xl border p-5 sm:flex-row sm:items-center ${channel.connected ? "border-[#c9ff4a]/20 bg-[#c9ff4a]/[0.035]" : "hairline bg-[#101512]"}`}>
      <span className={`grid size-11 flex-none place-items-center rounded-2xl ${channel.connected ? "bg-[#c9ff4a] text-black" : "bg-[#ff5f56]/10 text-[#ff7a70]"}`}><MonitorPlay size={22} /></span>
      <div className="flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="m-0 text-[14px] font-medium">{channel.connected ? channel.channelTitle : "Connect your YouTube channel"}</h3>{channel.connected && <span className="pill pill-acid"><Check size={10} /> OAUTH CONNECTED</span>}</div><p className="mb-0 mt-1.5 text-[11px] leading-5 text-muted">{channel.connected ? `Channel ID ${channel.channelId}. Access tokens stay on the server; upload bytes go directly to Google.` : channel.configured ? "Authorize youtube.upload and youtube.readonly with Google OAuth 2.0. You will return here after consent." : "OAuth credentials are not configured. Add YOUTUBE_CLIENT_ID and YOUTUBE_CLIENT_SECRET to enable real channel connection."}</p></div>
      {channel.connected ? <button onClick={onDisconnect} className="btn-secondary self-start">Disconnect</button> : <button onClick={onConnect} className="btn-primary self-start"><Link2 size={14} /> Connect channel</button>}
    </div>

    {readyJobs.length > 0 && <section className="mt-7"><div className="mb-3 flex items-center justify-between"><h3 className="m-0 text-[13px] font-medium">Ready to publish</h3><span className="eyebrow text-muted">{readyJobs.length} FINISHED CUTS</span></div><div className="grid gap-3 md:grid-cols-2">{readyJobs.map((job) => { const existing = uploads.find((upload) => upload.jobId === job.id && upload.status !== "uploaded"); const active = uploadingJobId === job.id; return <div key={job.id} className="panel flex items-center gap-4 rounded-2xl p-4"><span className="grid size-10 flex-none place-items-center rounded-xl bg-[#75dff3]/10 text-[#75dff3]"><FileVideo2 size={18} /></span><div className="min-w-0 flex-1"><h4 className="m-0 truncate text-[12px] font-medium">{job.topic}</h4><p className="m-0 mt-1 text-[10px] text-muted">{existing ? "Metadata draft saved" : "Metadata not generated"} · {job.duration}s</p>{active && <div className="progress-track mt-2"><div className="progress-fill" style={{ width: `${uploadProgress}%` }} /></div>}</div><button onClick={() => existing ? onPublish(existing, privacy[existing.id] || "unlisted") : onUpload(job)} disabled={active || !channel.connected} className="btn-secondary !rounded-xl">{active ? <Spinner /> : existing ? <Upload size={13} /> : <RefreshCw size={13} />}{active ? `${uploadProgress}%` : existing ? "Publish" : "Prepare & upload"}</button></div>;})}</div>{!channel.connected && <p className="mt-2 text-[10px] text-[#8e8770]">Connect YouTube to enable publishing. Metadata can still be prepared from Video Status after connection.</p>}</section>}

    <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div className="tab-scroll flex gap-1 overflow-x-auto rounded-full border hairline bg-[#0a0e0c] p-1">{["all", "draft", "uploaded", "failed"].map((item) => <button key={item} onClick={() => setFilter(item)} className={`rounded-full px-4 py-2 text-[10px] uppercase tracking-wider transition ${filter === item ? "bg-[#273128] text-[#e8efe8]" : "text-muted hover:text-white"}`}>{item}</button>)}</div><label className="relative"><Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input className="field !rounded-full !py-2 !pl-9 sm:w-64" placeholder="Search uploads" value={query} onChange={(event) => setQuery(event.target.value)} /></label></div>

    <div className="mt-4 overflow-hidden rounded-2xl border hairline">
      {!filtered.length ? <EmptyState icon={<History size={21} />} title={uploads.length ? "No uploads in this view" : "No upload drafts yet"} copy={uploads.length ? "Change the status filter or search for a different title." : "Render a video first. Auto Video Pilot will generate its title, description, tags and hashtags before anything is sent to YouTube."} /> : <AnimatePresence initial={false}>{filtered.map((upload) => { const active = uploadingJobId === upload.jobId; const isExpanded = expanded === upload.id; return <motion.article layout key={upload.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="border-b hairline bg-[#0c100e] last:border-0">
        <div className="grid gap-4 p-5 md:grid-cols-[minmax(0,1fr)_130px_120px_36px] md:items-center"><div className="min-w-0"><div className="mb-2 flex flex-wrap items-center gap-2"><span className={`pill ${upload.status === "uploaded" ? "pill-acid" : upload.status === "failed" ? "pill-danger" : upload.status === "uploading" ? "pill-blue" : ""}`}>{upload.status.toUpperCase()}</span>{upload.youtubeUrl && <a href={upload.youtubeUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-[10px] text-[#c9ff4a] hover:underline">View on YouTube <ArrowUpRight size={11} /></a>}</div><h3 className="m-0 text-[13px] font-medium leading-5">{upload.title}</h3><p className="m-0 mt-1.5 truncate text-[10px] text-muted">{upload.topic}</p>{active && <div className="mt-3 flex items-center gap-3"><div className="progress-track flex-1"><div className="progress-fill" style={{ width: `${uploadProgress}%` }} /></div><span className="font-mono text-[10px] text-[#c9ff4a]">{uploadProgress}%</span></div>}{upload.error && <p className="mb-0 mt-2 flex items-center gap-1 text-[10px] text-[#ff9b85]"><CircleAlert size={11} />{upload.error}</p>}</div><div><span className="eyebrow text-muted">FILE SIZE</span><p className="m-0 mt-1 font-mono text-[11px]">{formatBytes(upload.fileSize)}</p></div><div><span className="eyebrow text-muted">CREATED</span><p className="m-0 mt-1 font-mono text-[11px]">{new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short" }).format(new Date(upload.createdAt))}</p></div><button onClick={() => toggle(upload)} className="icon-btn" aria-label="Show upload metadata"><ChevronDown size={15} className={`transition ${isExpanded ? "rotate-180" : ""}`} /></button></div>
        <AnimatePresence initial={false}>{isExpanded && <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden"><div className="border-t hairline bg-[#090d0b] p-5 sm:p-6"><div className="grid gap-5 lg:grid-cols-[1fr_.8fr]"><div><label><span className="field-label">YOUTUBE TITLE · {draft.title.length}/100</span><input className="field" maxLength={100} value={draft.title} disabled={upload.status === "uploaded"} onChange={(event) => setDraft({ ...draft, title: event.target.value })} /></label><label className="mt-4 block"><span className="field-label">DESCRIPTION</span><textarea className="field min-h-36 resize-y leading-5" value={draft.description} disabled={upload.status === "uploaded"} onChange={(event) => setDraft({ ...draft, description: event.target.value })} /></label><label className="mt-4 block"><span className="field-label">TAGS · COMMA SEPARATED</span><textarea className="field min-h-20 resize-y" value={draft.tags} disabled={upload.status === "uploaded"} onChange={(event) => setDraft({ ...draft, tags: event.target.value })} /></label></div><div><span className="field-label flex items-center gap-2"><Tags size={12} /> GENERATED HASHTAGS</span><div className="flex flex-wrap gap-2">{upload.hashtags.map((tag) => <span key={tag} className="pill pill-blue">{tag}</span>)}</div><div className="mt-5 rounded-xl border hairline p-4"><span className="eyebrow text-muted">UPLOAD CHECK</span>{["Science & Technology category", "Synthetic media disclosure", "Made for kids: No"].map((text) => <p key={text} className="mb-0 mt-3 flex items-center gap-2 text-[10px] text-[#9da9a0]"><Check size={11} className="text-[#c9ff4a]" />{text}</p>)}</div>{upload.status !== "uploaded" && <><label className="mt-5 block"><span className="field-label">VISIBILITY</span><select className="field" value={privacy[upload.id] || "unlisted"} onChange={(event) => setPrivacy({ ...privacy, [upload.id]: event.target.value })}><option value="unlisted">Unlisted · review before public</option><option value="private">Private</option><option value="public">Public</option></select></label><div className="mt-4 flex flex-wrap gap-2"><button disabled={saving} onClick={() => save(upload)} className="btn-secondary !rounded-xl">{saving ? <Spinner /> : <Pencil size={13} />} Save metadata</button><button disabled={!channel.connected || active} onClick={() => onPublish(upload, privacy[upload.id] || "unlisted")} className="btn-primary !rounded-xl">{active ? <Spinner /> : <Upload size={13} />}{upload.status === "failed" ? "Retry upload" : "Upload now"}</button></div></>}</div></div></div></motion.div>}</AnimatePresence>
      </motion.article>;})}</AnimatePresence>}
    </div>
  </div>;
}
