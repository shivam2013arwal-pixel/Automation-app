"use client";

import type { DashboardData, ScheduleSettings, TabId, UploadRecord, VideoJob, VideoMetadata } from "@/lib/domain";
import { Hero } from "@/components/hero";
import { ScheduleTab } from "@/components/schedule-tab";
import { TopicComposer, TrendingTab, type CreateJobInput } from "@/components/trending-tab";
import { UploadsTab } from "@/components/uploads-tab";
import { VideoStatusTab } from "@/components/video-status-tab";
import { Toasts, type ToastMessage } from "@/components/ui";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, CalendarClock, Check, ChevronRight, CircleDot, Clapperboard, Command, History, Menu, Radio, Smartphone, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

const tabs: Array<{ id: TabId; label: string; icon: typeof Radio }> = [
  { id: "trending", label: "Trending", icon: Radio },
  { id: "videos", label: "Video Status", icon: Clapperboard },
  { id: "uploads", label: "Upload History", icon: History },
  { id: "schedule", label: "Schedule Settings", icon: CalendarClock },
];

async function responseJson<T>(response: Response): Promise<T> {
  const payload = await response.json() as T & { error?: string };
  if (!response.ok) throw new Error(payload.error || `Request failed (${response.status}).`);
  return payload;
}

export function PilotApp({ initialData }: { initialData: DashboardData }) {
  const [data, setData] = useState(initialData);
  const [activeTab, setActiveTab] = useState<TabId>("trending");
  const [composerOpen, setComposerOpen] = useState(false);
  const [selectedTopic, setSelectedTopic] = useState<DashboardData["topics"][number] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [renderingJobId, setRenderingJobId] = useState<string | null>(null);
  const [uploadingJobId, setUploadingJobId] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [notificationState, setNotificationState] = useState<NotificationPermission | "unsupported">("default");
  const [mobileMenu, setMobileMenu] = useState(false);
  const abortRender = useRef<AbortController | null>(null);
  const dataRef = useRef(data);
  const busyRef = useRef({ rendering: false, uploading: false });
  const toastCounter = useRef(0);
  dataRef.current = data;
  busyRef.current = { rendering: Boolean(renderingJobId), uploading: Boolean(uploadingJobId) };

  const toast = useCallback((title: string, detail?: string, tone: ToastMessage["tone"] = "success") => {
    const id = ++toastCounter.current;
    setToasts((items) => [...items.slice(-3), { id, title, detail, tone }]);
    window.setTimeout(() => setToasts((items) => items.filter((item) => item.id !== id)), 6500);
  }, []);

  const refreshDashboard = useCallback(async () => {
    const next = await responseJson<DashboardData>(await fetch("/api/dashboard", { cache: "no-store" }));
    setData(next);
    return next;
  }, []);

  const changeTab = useCallback((tab: TabId, scroll = true) => {
    setActiveTab(tab);
    window.localStorage.setItem("avp-active-tab", tab);
    if (scroll) window.setTimeout(() => document.getElementById("workspace")?.scrollIntoView({ behavior: "smooth", block: "start" }), 20);
  }, []);

  useEffect(() => {
    const saved = window.localStorage.getItem("avp-active-tab") as TabId | null;
    if (saved && tabs.some((tab) => tab.id === saved)) setActiveTab(saved);
    setNotificationState(typeof Notification === "undefined" ? "unsupported" : Notification.permission);
    const params = new URLSearchParams(window.location.search);
    if (params.get("youtube") === "connected") { toast("YouTube channel connected", "OAuth tokens are stored server-side. Your finished cuts can now upload."); refreshDashboard().catch(() => undefined); }
    if (params.get("youtube") === "error") toast("YouTube connection failed", "Check the activity trail and Google OAuth configuration, then try again.", "error");
  }, [refreshDashboard, toast]);

  const updateJob = useCallback((job: VideoJob) => {
    setData((current) => {
      const next = { ...current, jobs: current.jobs.some((item) => item.id === job.id) ? current.jobs.map((item) => item.id === job.id ? { ...item, ...job } : item) : [job, ...current.jobs] };
      dataRef.current = next;
      return next;
    });
  }, []);

  const patchJob = useCallback(async (jobId: string, values: Record<string, unknown>) => {
    const payload = await responseJson<{ job: VideoJob }>(await fetch(`/api/jobs/${jobId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(values) }));
    updateJob(payload.job);
    return payload.job;
  }, [updateJob]);

  const prepareMetadata = useCallback(async (job: VideoJob) => {
    const payload = await responseJson<{ metadata: VideoMetadata; upload: UploadRecord; warning?: string }>(await fetch(`/api/jobs/${job.id}/metadata`, { method: "POST" }));
    setData((current) => ({ ...current, uploads: current.uploads.some((item) => item.id === payload.upload.id) ? current.uploads.map((item) => item.id === payload.upload.id ? { ...payload.upload, topic: job.topic } : item) : [{ ...payload.upload, topic: job.topic }, ...current.uploads], jobs: current.jobs.map((item) => item.id === job.id ? { ...item, metadata: payload.metadata } : item) }));
    if (payload.warning) toast("Local metadata used", payload.warning, "info");
    return payload.upload;
  }, [toast]);

  const publishUpload = useCallback(async (upload: UploadRecord, privacy = "unlisted") => {
    const current = dataRef.current;
    const job = current.jobs.find((item) => item.id === upload.jobId);
    if (!job?.videoUrl) { toast("Video file unavailable", "Render or attach a video before creating an upload session.", "error"); return; }
    if (!current.channel.connected) { toast("Connect YouTube first", "OAuth authorization is required before upload.", "error"); changeTab("uploads"); return; }
    if (busyRef.current.uploading) { toast("Another upload is active", "Wait for the current byte transfer to finish.", "info"); return; }
    setUploadingJobId(job.id); setUploadProgress(0); busyRef.current.uploading = true;
    let lastSaved = -10;
    try {
      toast("Preparing resumable upload", "Fetching the saved video and requesting a Google upload session.", "info");
      const videoResponse = await fetch(job.videoUrl);
      if (!videoResponse.ok) throw new Error("The saved video could not be read. Attach it again.");
      const blob = await videoResponse.blob();
      const session = await responseJson<{ uploadUrl: string }>(await fetch("/api/youtube/upload-session", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uploadId: upload.id, fileSize: blob.size, mimeType: blob.type || job.mimeType || "video/mp4", privacyStatus: privacy }) }));
      setData((state) => ({ ...state, uploads: state.uploads.map((item) => item.id === upload.id ? { ...item, status: "uploading", fileSize: blob.size } : item) }));
      const resource = await new Promise<{ id?: string; error?: { message?: string } }>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("PUT", session.uploadUrl);
        xhr.setRequestHeader("Content-Type", blob.type || "video/mp4");
        xhr.upload.onprogress = (event) => {
          if (!event.lengthComputable) return;
          const progress = Math.min(99, Math.round(event.loaded / event.total * 100));
          setUploadProgress(progress);
          setData((state) => ({ ...state, uploads: state.uploads.map((item) => item.id === upload.id ? { ...item, progress, status: "uploading" } : item) }));
          if (progress - lastSaved >= 10) {
            lastSaved = progress;
            void fetch(`/api/uploads/${upload.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ progress }) });
          }
        };
        xhr.onerror = () => reject(new Error("The direct Google upload failed. Check network/CORS access and retry; the saved video is unchanged."));
        xhr.onabort = () => reject(new Error("Upload was cancelled."));
        xhr.onload = () => {
          try {
            const result = JSON.parse(xhr.responseText || "{}") as { id?: string; error?: { message?: string } };
            if (xhr.status >= 200 && xhr.status < 300 && result.id) resolve(result);
            else reject(new Error(result.error?.message || `YouTube upload failed (${xhr.status}).`));
          } catch { reject(new Error("YouTube returned an unreadable upload response.")); }
        };
        xhr.send(blob);
      });
      const complete = await responseJson<{ upload: UploadRecord; youtubeUrl: string; notification: string }>(await fetch("/api/youtube/upload-complete", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uploadId: upload.id, videoId: resource.id }) }));
      setUploadProgress(100);
      setData((state) => ({ ...state, uploads: state.uploads.map((item) => item.id === upload.id ? { ...complete.upload, topic: job.topic } : item), jobs: state.jobs.map((item) => item.id === job.id ? { ...item, status: "uploaded", stage: "Published to YouTube", progress: 100 } : item) }));
      if (typeof Notification !== "undefined" && Notification.permission === "granted") new Notification(complete.notification, { body: complete.upload.title });
      toast("Video uploaded ✅", complete.upload.title);
      await refreshDashboard();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Upload failed.";
      await fetch("/api/youtube/upload-complete", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uploadId: upload.id, error: message }) }).catch(() => undefined);
      setData((state) => ({ ...state, uploads: state.uploads.map((item) => item.id === upload.id ? { ...item, status: "failed", error: message } : item) }));
      toast("Upload needs attention", message, "error");
    } finally {
      setUploadingJobId(null); busyRef.current.uploading = false;
    }
  }, [changeTab, refreshDashboard, toast]);

  const uploadJob = useCallback(async (job: VideoJob) => {
    if (!job.videoUrl) { toast("No finished video", "The job must be ready before metadata and upload.", "error"); return; }
    if (!dataRef.current.channel.connected) { toast("Connect YouTube first", "Your video is safe. Connect a channel from Upload History, then publish it.", "info"); changeTab("uploads"); return; }
    try {
      const existing = dataRef.current.uploads.find((upload) => upload.jobId === job.id && upload.status !== "uploaded");
      const upload = existing || await prepareMetadata(job);
      await publishUpload(upload, "unlisted");
    } catch (error) { toast("Could not prepare upload", error instanceof Error ? error.message : "Unknown error", "error"); }
  }, [changeTab, prepareMetadata, publishUpload, toast]);

  const startRender = useCallback(async (job: VideoJob, quality: "draft" | "standard" = "standard") => {
    if (busyRef.current.rendering) { toast("Renderer is busy", "Cancel or finish the active local render first.", "info"); return; }
    if (job.provider !== "local") return;
    const controller = new AbortController();
    abortRender.current = controller;
    setRenderingJobId(job.id); busyRef.current.rendering = true;
    let lastSaved = -10;
    try {
      await patchJob(job.id, { status: "processing", stage: "Initializing local video encoder", progress: 4, error: "" });
      const { renderLocalVideo } = await import("@/lib/video-renderer");
      const blob = await renderLocalVideo(job, {
        quality,
        signal: controller.signal,
        onProgress: (progress, stage) => {
          setData((state) => ({ ...state, jobs: state.jobs.map((item) => item.id === job.id ? { ...item, status: "processing", progress, stage } : item) }));
          if (progress - lastSaved >= 8 || progress >= 96) {
            lastSaved = progress;
            void fetch(`/api/jobs/${job.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ progress, stage, status: "processing" }) });
          }
        },
      });
      const saved = await responseJson<{ job: VideoJob }>(await fetch(`/api/jobs/${job.id}/media`, { method: "POST", headers: { "Content-Type": blob.type }, body: blob }));
      updateJob(saved.job);
      toast("Video render complete", `${(blob.size / 1024 / 1024).toFixed(1)} MB ${blob.type.includes("webm") ? "WebM" : "MP4"} saved. Review or download the real file.`);
      if (saved.job.autoUpload) {
        if (dataRef.current.channel.connected) await uploadJob(saved.job);
        else toast("Render ready · upload paused", "Auto-upload is on, but no YouTube channel is connected.", "info");
      }
      await refreshDashboard();
    } catch (error) {
      const aborted = error instanceof DOMException && error.name === "AbortError";
      const message = aborted ? "Render cancelled by user." : error instanceof Error ? error.message : "Local rendering failed.";
      await patchJob(job.id, aborted ? { status: "queued", stage: "Render cancelled · ready to retry", progress: 8, error: "" } : { status: "failed", stage: "Renderer needs attention", error: message }).catch(() => undefined);
      toast(aborted ? "Render cancelled" : "Render failed", message, aborted ? "info" : "error");
    } finally {
      setRenderingJobId(null); busyRef.current.rendering = false; abortRender.current = null;
    }
  }, [patchJob, refreshDashboard, toast, updateJob, uploadJob]);

  const createJob = useCallback(async (input: CreateJobInput) => {
    try {
      const payload = await responseJson<{ job: VideoJob; warning?: string }>(await fetch("/api/jobs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) }));
      updateJob(payload.job);
      changeTab("videos");
      toast("Production brief created", payload.job.topic);
      if (payload.warning) toast("Script fallback active", payload.warning, "info");
      if (payload.job.provider === "local") window.setTimeout(() => void startRender(payload.job, input.quality), 100);
      return true;
    } catch (error) { toast("Could not create job", error instanceof Error ? error.message : "Unknown error", "error"); return false; }
  }, [changeTab, startRender, toast, updateJob]);

  const handoff = useCallback(async (job: VideoJob) => {
    try {
      const payload = await responseJson<{ deepLink?: string; note?: string; mode: string; job?: VideoJob }>(await fetch("/api/whatsapp/handoff", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jobId: job.id }) }));
      if (payload.deepLink) {
        const popup = window.open(payload.deepLink, "_blank", "noopener,noreferrer");
        if (!popup) window.location.href = payload.deepLink;
        toast("WhatsApp handoff prepared", payload.note, "info");
      } else {
        if (payload.job) updateJob(payload.job);
        toast("Prompt dispatched", "Waiting for a returned video through the signed WhatsApp webhook.", "info");
      }
      await refreshDashboard();
    } catch (error) { toast("WhatsApp handoff failed", error instanceof Error ? error.message : "Unknown error", "error"); }
  }, [refreshDashboard, toast, updateJob]);

  const attachVideo = useCallback(async (job: VideoJob, file: File) => {
    if (!file.type.startsWith("video/")) { toast("Choose a video file", "MP4, WebM and QuickTime files are accepted.", "error"); return; }
    try {
      const payload = await responseJson<{ job: VideoJob }>(await fetch(`/api/jobs/${job.id}/media`, { method: "POST", headers: { "Content-Type": file.type }, body: file }));
      updateJob(payload.job);
      toast("Returned video saved", `${file.name} is ready to preview, download and upload.`);
      if (payload.job.autoUpload && dataRef.current.channel.connected) await uploadJob(payload.job);
      await refreshDashboard();
    } catch (error) { toast("Could not save video", error instanceof Error ? error.message : "Unknown error", "error"); }
  }, [refreshDashboard, toast, updateJob, uploadJob]);

  const refreshTrends = useCallback(async () => {
    setRefreshing(true);
    try {
      const payload = await responseJson<{ topics: DashboardData["topics"]; mode: string; message: string }>(await fetch("/api/trending", { method: "POST" }));
      setData((state) => ({ ...state, topics: payload.topics }));
      toast(payload.mode === "youtube" ? "Live trends refreshed" : "Practice feed retained", payload.message, payload.mode === "youtube" ? "success" : "info");
    } catch (error) { toast("Trend refresh failed", error instanceof Error ? error.message : "Unknown error", "error"); } finally { setRefreshing(false); }
  }, [toast]);

  const saveSchedule = useCallback(async (settings: Partial<ScheduleSettings>) => {
    setSavingSchedule(true);
    try {
      const payload = await responseJson<{ schedule: ScheduleSettings }>(await fetch("/api/schedule", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(settings) }));
      setData((state) => ({ ...state, schedule: payload.schedule }));
      toast(payload.schedule.enabled ? "Autopilot schedule saved" : "Autopilot paused", payload.schedule.enabled ? `Next run ${new Date(payload.schedule.nextRunAt!).toLocaleString()}` : "You can still run the pipeline manually.");
      await refreshDashboard();
    } catch (error) { toast("Schedule not saved", error instanceof Error ? error.message : "Unknown error", "error"); } finally { setSavingSchedule(false); }
  }, [refreshDashboard, toast]);

  const runNow = useCallback(async () => {
    const topic = dataRef.current.topics[0];
    if (!topic) { toast("No trend available", "Refresh the trending feed first.", "error"); return; }
    const settings = dataRef.current.schedule;
    await createJob({ topic: topic.title, topicExternalId: topic.externalId, language: settings.language, duration: 60, provider: settings.provider, autoUpload: settings.autoUpload, quality: "standard" });
  }, [createJob, toast]);

  useEffect(() => {
    const checkSchedule = async () => {
      try {
        const payload = await responseJson<{ due: boolean; job?: VideoJob; schedule: ScheduleSettings }>(await fetch("/api/schedule/tick", { method: "POST" }));
        setData((state) => ({ ...state, schedule: payload.schedule }));
        if (payload.due && payload.job) {
          updateJob(payload.job); changeTab("videos");
          toast("Scheduled run started", payload.job.topic, "info");
          if (payload.job.provider === "local") await startRender(payload.job, "standard");
          if (payload.job.provider === "cloud") await handoff(payload.job);
          if (payload.job.provider === "hyv") toast("Scheduled handoff needs you", "Open Video Status and send the prepared WhatsApp prompt.", "info");
        }
      } catch { /* Retried on the next interval; manual controls remain available. */ }
    };
    const interval = window.setInterval(() => { if (!document.hidden) void checkSchedule(); }, 30_000);
    void checkSchedule();
    return () => window.clearInterval(interval);
  }, [changeTab, handoff, startRender, toast, updateJob]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      if (!document.hidden && !busyRef.current.rendering && !busyRef.current.uploading) refreshDashboard().catch(() => undefined);
    }, 20_000);
    return () => window.clearInterval(interval);
  }, [refreshDashboard]);

  const deleteJob = useCallback(async (job: VideoJob) => {
    if (!window.confirm(`Delete “${job.topic}” and its upload drafts?`)) return;
    try {
      await responseJson<{ ok: boolean }>(await fetch(`/api/jobs/${job.id}`, { method: "DELETE" }));
      setData((state) => ({ ...state, jobs: state.jobs.filter((item) => item.id !== job.id), uploads: state.uploads.filter((item) => item.jobId !== job.id) }));
      toast("Job deleted", "Its database record and upload drafts were removed.", "info");
    } catch (error) { toast("Delete failed", error instanceof Error ? error.message : "Unknown error", "error"); }
  }, [toast]);

  const saveMetadata = useCallback(async (upload: UploadRecord, values: { title: string; description: string; tags: string[] }) => {
    try {
      const payload = await responseJson<{ upload: UploadRecord }>(await fetch(`/api/uploads/${upload.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(values) }));
      setData((state) => ({ ...state, uploads: state.uploads.map((item) => item.id === upload.id ? { ...payload.upload, topic: item.topic } : item) }));
      toast("Metadata saved", "Your edits will be used for the next resumable upload session.");
    } catch (error) { toast("Metadata not saved", error instanceof Error ? error.message : "Unknown error", "error"); }
  }, [toast]);

  const openComposer = (topic: DashboardData["topics"][number] | null) => { setSelectedTopic(topic); setComposerOpen(true); };
  const live = data.capabilities.youtubeData && data.topics.some((topic) => topic.source === "youtube");

  return <main className="min-h-screen overflow-clip bg-[#080b0a]">
    <header className="fixed inset-x-0 top-0 z-50 border-b hairline bg-[#080b0a]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-[76px] max-w-[1500px] items-center justify-between px-5 sm:px-8 lg:px-12">
        <a href="#top" className="flex items-center gap-3 text-inherit no-underline"><span className="relative grid size-9 place-items-center rounded-xl bg-[#c9ff4a] text-black"><Command size={17} /><span className="absolute -right-1 -top-1 size-2.5 rounded-full border-2 border-[#080b0a] bg-[#75dff3]" /></span><span><strong className="block text-[13px] font-semibold tracking-tight">Auto Video Pilot</strong><span className="eyebrow block text-[8px] text-muted">YOUTUBE AUTOMATION SYSTEM</span></span></a>
        <div className="hidden items-center gap-2 md:flex"><span className={`pill mr-2 ${data.channel.connected ? "pill-acid" : ""}`}><CircleDot size={10} />{data.channel.connected ? data.channel.channelTitle : "CHANNEL NOT CONNECTED"}</span><a href="/android" className="btn-secondary"><Smartphone size={14} /> Flutter + APK guide</a><button onClick={() => openComposer(data.topics[0] || null)} className="btn-primary">New pipeline <ArrowUpRight size={14} /></button></div>
        <button onClick={() => setMobileMenu(!mobileMenu)} className="icon-btn md:hidden" aria-label="Toggle menu">{mobileMenu ? <X size={17} /> : <Menu size={17} />}</button>
      </div>
      <AnimatePresence>{mobileMenu && <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden border-t hairline md:hidden"><div className="flex flex-col gap-2 p-5"><a href="/android" className="btn-secondary"><Smartphone size={14} /> Flutter + APK guide</a><button onClick={() => { setMobileMenu(false); openComposer(data.topics[0] || null); }} className="btn-primary">New pipeline <ArrowUpRight size={14} /></button></div></motion.div>}</AnimatePresence>
    </header>

    <div id="top"><Hero data={data} onStart={() => openComposer(data.topics[0] || null)} onExplore={() => changeTab("trending")} /></div>

    <section id="workspace" className="relative scroll-mt-[76px] px-5 py-16 sm:px-8 sm:py-20 lg:px-12">
      <div className="mx-auto max-w-[1500px]">
        <motion.div initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: .2 }} transition={{ duration: .65 }} className="mb-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div><span className="eyebrow text-[#c9ff4a]">MISSION CONTROL</span><p className="m-0 mt-2 text-[12px] text-muted">Four connected workspaces. One persistent production state.</p></div>
          <div className="tab-scroll flex gap-1 overflow-x-auto rounded-2xl border hairline bg-[#0c100e] p-1.5 lg:rounded-full">
            {tabs.map((tab) => <button key={tab.id} onClick={() => changeTab(tab.id, false)} className={`relative flex flex-none items-center gap-2 rounded-xl px-4 py-3 text-[11px] font-medium transition lg:rounded-full ${activeTab === tab.id ? "text-[#10150d]" : "text-[#8e9a91] hover:text-white"}`}>{activeTab === tab.id && <motion.span layoutId="active-dashboard-tab" className="absolute inset-0 rounded-xl bg-[#c9ff4a] lg:rounded-full" transition={{ type: "spring", stiffness: 400, damping: 32 }} />}<tab.icon size={14} className="relative z-10" /><span className="relative z-10">{tab.label}</span>{tab.id === "videos" && data.jobs.some((job) => ["processing", "uploading"].includes(job.status)) && <span className="relative z-10 size-1.5 rounded-full bg-current" />}</button>)}
          </div>
        </motion.div>

        <AnimatePresence mode="wait">
          <motion.div key={activeTab} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: .28, ease: [0.22, 1, 0.36, 1] }}>
            {activeTab === "trending" && <TrendingTab topics={data.topics} live={live} refreshing={refreshing} onRefresh={refreshTrends} onUse={(topic) => openComposer(topic)} onCustom={() => openComposer(null)} />}
            {activeTab === "videos" && <VideoStatusTab jobs={data.jobs} renderingJobId={renderingJobId} uploadingJobId={uploadingJobId} uploadProgress={uploadProgress} onExplore={() => changeTab("trending")} onRender={(job) => void startRender(job)} onCancel={() => abortRender.current?.abort()} onHandoff={(job) => void handoff(job)} onMarkSent={(job) => void patchJob(job.id, { status: "processing", stage: "Prompt confirmed sent · waiting for returned video", progress: 12 }).then(() => toast("Waiting for Hyv", "Attach the returned video when it arrives. No automatic success is assumed.", "info"))} onAttach={attachVideo} onDelete={(job) => void deleteJob(job)} onUpload={(job) => void uploadJob(job)} />}
            {activeTab === "uploads" && <UploadsTab uploads={data.uploads} jobs={data.jobs} channel={data.channel} uploadingJobId={uploadingJobId} uploadProgress={uploadProgress} onConnect={() => { if (data.capabilities.youtubeOAuth) window.location.href = "/api/youtube/connect"; else toast("OAuth setup required", "Add the Google client credentials described in the Flutter + APK guide.", "error"); }} onDisconnect={() => { if (window.confirm("Disconnect this YouTube channel?")) void fetch("/api/youtube/disconnect", { method: "POST" }).then(refreshDashboard).then(() => toast("YouTube disconnected", "Saved videos and history remain in this workspace.", "info")); }} onUpload={(job) => void uploadJob(job)} onPublish={(upload, privacy) => void publishUpload(upload, privacy)} onSaveMetadata={saveMetadata} />}
            {activeTab === "schedule" && <ScheduleTab schedule={data.schedule} activities={data.activities} capabilities={data.capabilities} saving={savingSchedule} onSave={saveSchedule} onRunNow={() => void runNow()} notificationState={notificationState} onNotifications={() => { if (typeof Notification !== "undefined") void Notification.requestPermission().then((permission) => { setNotificationState(permission); toast(permission === "granted" ? "Notifications enabled" : "Notification permission not granted", permission === "granted" ? "Upload completion alerts will appear on this device." : "You can change this in browser settings.", permission === "granted" ? "success" : "info"); }); }} />}
          </motion.div>
        </AnimatePresence>
      </div>
    </section>

    <footer className="border-t hairline px-5 py-10 sm:px-8 lg:px-12"><div className="mx-auto flex max-w-[1500px] flex-col gap-6 md:flex-row md:items-center md:justify-between"><div><div className="flex items-center gap-2 text-[12px] font-semibold"><Command size={14} className="text-[#c9ff4a]" /> Auto Video Pilot</div><p className="mb-0 mt-2 max-w-lg text-[10px] leading-5 text-muted">Real APIs where configured. Honest practice data where not. Your scripts, jobs, metadata and schedule persist in PostgreSQL; video files remain downloadable.</p></div><div className="flex flex-wrap gap-4 text-[10px] text-muted"><a href="/android" className="transition hover:text-[#c9ff4a]">Android source</a><a href="/android#environment" className="transition hover:text-[#c9ff4a]">Environment setup</a><a href="/api/health" className="transition hover:text-[#c9ff4a]">System health</a></div></div></footer>

    <TopicComposer open={composerOpen} topic={selectedTopic} cloudConfigured={data.capabilities.whatsappCloud} onClose={() => setComposerOpen(false)} onCreate={createJob} />
    <Toasts items={toasts} dismiss={(id) => setToasts((items) => items.filter((item) => item.id !== id))} />
    <AnimatePresence>{(renderingJobId || uploadingJobId) && activeTab !== "videos" && <motion.button initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }} onClick={() => changeTab("videos")} className="panel fixed bottom-5 left-5 z-40 flex items-center gap-3 rounded-full py-2 pl-3 pr-4 shadow-xl"><span className="grid size-7 place-items-center rounded-full bg-[#c9ff4a] text-black"><Clapperboard size={13} /></span><span className="text-left"><strong className="block text-[10px]">{uploadingJobId ? `Uploading ${uploadProgress}%` : "Rendering video"}</strong><span className="block text-[8px] text-muted">View live production <ChevronRight size={8} className="inline" /></span></span></motion.button>}</AnimatePresence>
  </main>;
}
