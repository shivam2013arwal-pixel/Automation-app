"use client";

import type { ActivityItem, DashboardData, GenerationProvider, ScheduleSettings } from "@/lib/domain";
import { Spinner } from "@/components/ui";
import { motion } from "motion/react";
import { Bell, BellRing, CalendarClock, Check, ChevronRight, CircleAlert, Clock3, Cloud, Database, KeyRound, MessageCircle, MonitorPlay, Play, Smartphone, TimerReset } from "lucide-react";
import { useState } from "react";

export function ScheduleTab({ schedule, activities, capabilities, saving, onSave, onRunNow, notificationState, onNotifications }: {
  schedule: ScheduleSettings;
  activities: ActivityItem[];
  capabilities: DashboardData["capabilities"];
  saving: boolean;
  onSave: (settings: Partial<ScheduleSettings>) => Promise<void>;
  onRunNow: () => void;
  notificationState: NotificationPermission | "unsupported";
  onNotifications: () => void;
}) {
  const [draft, setDraft] = useState(schedule);
  const [dirty, setDirty] = useState(false);
  const update = <K extends keyof ScheduleSettings>(key: K, value: ScheduleSettings[K]) => { setDraft((current) => ({ ...current, [key]: value })); setDirty(true); };
  const save = async () => { await onSave(draft); setDirty(false); };
  const nextRun = draft.enabled && draft.nextRunAt ? new Date(draft.nextRunAt) : null;

  return <div>
    <div className="flex flex-col justify-between gap-5 border-b hairline pb-7 md:flex-row md:items-end"><div><span className="eyebrow text-[#c9ff4a]">BACKGROUND AUTOMATION</span><h2 className="display m-0 mt-3 text-4xl sm:text-5xl">Schedule settings<span className="text-[#c9ff4a]">.</span></h2><p className="mb-0 mt-3 text-[13px] text-muted">Set the daily trigger. Every run selects trend #1 and creates a traceable production job.</p></div><div className="flex items-center gap-3 rounded-2xl border hairline bg-[#0c110e] p-4"><div><span className="eyebrow text-muted">AUTOPILOT</span><p className={`m-0 mt-1 text-[12px] font-medium ${draft.enabled ? "text-[#c9ff4a]" : "text-muted"}`}>{draft.enabled ? "Schedule enabled" : "Schedule paused"}</p></div><button role="switch" aria-checked={draft.enabled} data-on={draft.enabled} onClick={() => update("enabled", !draft.enabled)} className="switch" /></div></div>

    <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(320px,.9fr)]">
      <div className="space-y-5">
        <section className="panel rounded-2xl p-5 sm:p-6"><div className="flex items-center gap-3"><span className="grid size-9 place-items-center rounded-xl bg-[#c9ff4a]/10 text-[#c9ff4a]"><CalendarClock size={17} /></span><div><h3 className="m-0 text-[14px] font-medium">Run schedule</h3><p className="m-0 mt-1 text-[10px] text-muted">Timezone-safe trigger calculation</p></div></div><div className="mt-6 grid gap-4 sm:grid-cols-2"><label><span className="field-label">RUN TIME</span><input type="time" className="field !py-3 !text-lg !font-medium" value={draft.time} onChange={(event) => update("time", event.target.value)} /></label><label><span className="field-label">FREQUENCY</span><select className="field" value={draft.frequency} onChange={(event) => update("frequency", event.target.value as ScheduleSettings["frequency"])}><option value="daily">Every day</option><option value="weekdays">Weekdays only</option></select></label><label><span className="field-label">TIMEZONE</span><select className="field" value={draft.timezone} onChange={(event) => update("timezone", event.target.value)}><option>Asia/Kolkata</option><option>Asia/Dubai</option><option>Asia/Singapore</option><option>Europe/London</option><option>America/New_York</option><option>UTC</option></select></label><label><span className="field-label">SCRIPT LANGUAGE</span><select className="field" value={draft.language} onChange={(event) => update("language", event.target.value)}><option>Hinglish</option><option>Hindi</option><option>English</option></select></label></div><div className="mt-5 flex items-center justify-between gap-4 rounded-xl border hairline bg-[#0a0e0c] p-4"><div><span className="text-[12px] font-medium">Auto-upload after generation</span><p className="m-0 mt-1 text-[10px] leading-4 text-muted">Requires a connected channel. Visibility defaults to unlisted.</p></div><button role="switch" aria-checked={draft.autoUpload} data-on={draft.autoUpload} onClick={() => update("autoUpload", !draft.autoUpload)} className="switch" /></div></section>

        <section className="panel rounded-2xl p-5 sm:p-6"><div className="flex items-center gap-3"><span className="grid size-9 place-items-center rounded-xl bg-[#75dff3]/10 text-[#75dff3]"><TimerReset size={17} /></span><div><h3 className="m-0 text-[14px] font-medium">Generation route</h3><p className="m-0 mt-1 text-[10px] text-muted">What happens after the trend is selected</p></div></div><div className="mt-5 grid gap-2">{([
          { id: "local", icon: Smartphone, title: "Local Motion Studio", detail: "Web: dashboard must be open. Android: use native renderer implementation." },
          { id: "hyv", icon: MessageCircle, title: "Hyv / WhatsApp handoff", detail: "Creates a pending handoff; WhatsApp requires your manual send confirmation." },
          { id: "cloud", icon: Cloud, title: "WhatsApp Business bot", detail: capabilities.whatsappCloud ? "Dispatches prompt and waits for a signed media webhook." : "Unavailable until Cloud API credentials are configured." },
        ] as const).map((route) => <button key={route.id} disabled={route.id === "cloud" && !capabilities.whatsappCloud} onClick={() => update("provider", route.id)} className={`flex items-start gap-3 rounded-xl border p-4 text-left transition disabled:opacity-40 ${draft.provider === route.id ? "border-[#c9ff4a]/35 bg-[#c9ff4a]/[0.04]" : "hairline bg-[#0a0e0c] hover:bg-white/[0.02]"}`}><route.icon size={16} className={`mt-0.5 ${draft.provider === route.id ? "text-[#c9ff4a]" : "text-muted"}`} /><span className="flex-1"><strong className="block text-[12px] font-medium">{route.title}</strong><span className="mt-1 block text-[10px] leading-4 text-muted">{route.detail}</span></span><span className={`mt-1 size-3 rounded-full border ${draft.provider === route.id ? "border-[#c9ff4a] bg-[#c9ff4a]" : "border-[#465148]"}`} /></button>)}</div></section>

        <div className="flex flex-wrap gap-3"><button onClick={save} disabled={saving || !dirty} className="btn-primary !rounded-xl">{saving ? <Spinner /> : <Check size={14} />}{dirty ? "Save schedule" : "Schedule saved"}</button><button onClick={onRunNow} className="btn-secondary !rounded-xl"><Play size={13} /> Run full pipeline now</button></div>
      </div>

      <div className="space-y-5">
        <motion.section layout className={`relative overflow-hidden rounded-2xl border p-6 ${draft.enabled ? "border-[#c9ff4a]/25 bg-[#c9ff4a]/[0.04]" : "hairline bg-[#0d120f]"}`}><div className="grid-bg absolute inset-0 opacity-30" /><div className="relative"><div className="flex items-center justify-between"><span className="eyebrow text-muted">NEXT TRIGGER</span><Clock3 size={16} className={draft.enabled ? "text-[#c9ff4a]" : "text-muted"} /></div><p className="display mb-0 mt-6 text-4xl">{draft.enabled ? draft.time : "Paused"}</p><p className="mb-0 mt-2 text-[12px] text-muted">{nextRun ? new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: draft.timezone }).format(nextRun) : "Enable autopilot to calculate the next run"}</p><div className="mt-6 border-t hairline pt-4 text-[10px] leading-5 text-muted">Trending → generate video → metadata → YouTube upload → local notification “Video uploaded ✅”</div></div></motion.section>

        <section className="panel rounded-2xl p-5"><div className="flex items-center gap-3"><span className={`grid size-9 place-items-center rounded-xl ${notificationState === "granted" ? "bg-[#c9ff4a]/10 text-[#c9ff4a]" : "bg-white/5 text-muted"}`}>{notificationState === "granted" ? <BellRing size={16} /> : <Bell size={16} />}</span><div className="flex-1"><h3 className="m-0 text-[13px] font-medium">Completion notification</h3><p className="m-0 mt-1 text-[10px] leading-4 text-muted">{notificationState === "granted" ? "Browser permission granted" : notificationState === "denied" ? "Blocked in browser settings" : notificationState === "unsupported" ? "Use the Android app for background notifications" : "Required for local upload alerts"}</p></div>{notificationState === "default" && <button onClick={onNotifications} className="btn-secondary !px-3 !py-2">Enable</button>}</div></section>

        <section className="panel rounded-2xl p-5"><div className="flex items-center justify-between"><h3 className="m-0 text-[13px] font-medium">Integration health</h3><span className="eyebrow text-muted">LIVE CONFIG</span></div><div className="mt-4 space-y-1">{[
          { label: "YouTube Data API v3", detail: "IN / category 28", ok: capabilities.youtubeData, icon: Database },
          { label: "Gemini API", detail: "Scripts + metadata", ok: capabilities.gemini, icon: KeyRound },
          { label: "YouTube OAuth 2.0", detail: "Resumable upload", ok: capabilities.youtubeOAuth, icon: MonitorPlay },
          { label: "WhatsApp Cloud API", detail: "Optional business bot", ok: capabilities.whatsappCloud, icon: Cloud },
        ].map((item) => <div key={item.label} className="flex items-center gap-3 border-b hairline py-3 last:border-0"><item.icon size={14} className={item.ok ? "text-[#c9ff4a]" : "text-[#5d685f]"} /><div className="flex-1"><p className="m-0 text-[11px]">{item.label}</p><span className="text-[9px] text-muted">{item.detail}</span></div><span className={`font-mono text-[9px] ${item.ok ? "text-[#c9ff4a]" : "text-[#727b74]"}`}>{item.ok ? "READY" : "SETUP"}</span></div>)}</div><a href="/android#environment" className="mt-4 flex items-center justify-between rounded-xl bg-white/[0.03] p-3 text-[10px] text-[#b8c3ba] transition hover:bg-white/[0.05]">Open environment & APK guide <ChevronRight size={13} /></a></section>

        <section className="rounded-2xl border border-[#75dff3]/15 bg-[#75dff3]/[0.025] p-5"><div className="flex gap-3"><CircleAlert size={16} className="mt-0.5 flex-none text-[#75dff3]" /><div><h3 className="m-0 text-[12px] font-medium text-[#b8d7db]">Browser vs Android execution</h3><p className="mb-0 mt-2 text-[10px] leading-5 text-[#819b9d]">This web workspace checks due schedules while open. It cannot claim closed-browser background execution. The downloadable Flutter app registers WorkManager tasks and local notifications for Android background runs; remote generation is required when the device cannot render.</p></div></div></section>
      </div>
    </div>

    <section className="mt-8 border-t hairline pt-7"><div className="mb-4 flex items-center justify-between"><h3 className="m-0 text-[13px] font-medium">Automation activity</h3><span className="eyebrow text-muted">LATEST 20 EVENTS</span></div>{activities.length ? <div className="grid gap-2 md:grid-cols-2">{activities.slice(0, 10).map((activity) => <div key={activity.id} className="flex items-start gap-3 rounded-xl border hairline bg-[#0b0f0d] p-3"><span className={`mt-1.5 size-1.5 flex-none rounded-full ${activity.kind === "error" ? "bg-[#ff8f78]" : activity.kind === "upload" ? "bg-[#c9ff4a]" : "bg-[#627067]"}`} /><div><p className="m-0 text-[10px] leading-5 text-[#a9b4ac]">{activity.message}</p><span className="font-mono text-[8px] text-[#59645c]">{new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(activity.createdAt))} · {activity.kind.toUpperCase()}</span></div></div>)}</div> : <div className="rounded-xl border border-dashed hairline p-6 text-center text-[11px] text-muted">No activity yet. Run the pipeline once to create an auditable event trail.</div>}</section>
  </div>;
}
