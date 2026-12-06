"use client";

import type { DashboardData } from "@/lib/domain";
import { formatViews } from "@/lib/domain";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { ArrowDown, ArrowUpRight, Check, Clapperboard, Radio, Sparkles, Upload } from "lucide-react";
import { useRef } from "react";

export function Hero({ data, onStart, onExplore }: { data: DashboardData; onStart: () => void; onExplore: () => void }) {
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const phoneScale = useTransform(scrollYProgress, [0, 1], [1, .77]);
  const phoneRotate = useTransform(scrollYProgress, [0, 1], [4, -7]);
  const phoneY = useTransform(scrollYProgress, [0, 1], [0, 150]);
  const clip = useTransform(scrollYProgress, [0, 1], ["inset(0% 0% 0% 0% round 34px)", "inset(12% 9% 12% 9% round 80px)"]);
  const headlineY = useTransform(scrollYProgress, [0, 1], [0, -100]);
  const backdropScale = useTransform(scrollYProgress, [0, 1], [1, 1.25]);
  const convergeX = useTransform(scrollYProgress, [0, .75], [0, 120]);
  const convergeOpposite = useTransform(scrollYProgress, [0, .75], [0, -120]);
  const topic = data.topics[0];
  const ready = data.jobs.filter((job) => ["ready", "uploaded"].includes(job.status)).length;
  const uploaded = data.uploads.filter((upload) => upload.status === "uploaded").length;
  const active = data.jobs.find((job) => ["processing", "uploading", "queued"].includes(job.status));

  const enter = (delay: number) => ({ initial: { y: "115%" }, animate: { y: 0 }, transition: { duration: reduced ? 0 : .85, delay: reduced ? 0 : delay, ease: [0.16, 1, 0.3, 1] as const } });

  return <section ref={ref} className="relative min-h-[100svh] overflow-hidden border-b hairline">
    <motion.div style={reduced ? undefined : { scale: backdropScale }} className="grid-bg absolute inset-0 opacity-70" />
    <div className="hero-vignette absolute inset-0" />
    <div className="noise" />
    <motion.div style={reduced ? undefined : { scale: phoneScale }} className="pulse-ring absolute -right-40 top-[5%] size-[680px] rounded-full border border-[#c9ff4a]/15" />
    <div className="absolute right-[8%] top-[22%] size-72 rounded-full bg-[#c9ff4a]/[0.06] blur-[100px]" />

    <div className="relative mx-auto flex min-h-[100svh] w-full max-w-[1500px] flex-col px-5 pb-8 pt-28 sm:px-8 lg:px-12 lg:pt-32">
      <div className="grid flex-1 items-center gap-10 lg:grid-cols-[1.08fr_.92fr] lg:gap-16">
        <motion.div style={reduced ? undefined : { y: headlineY }} className="relative z-10 max-w-3xl py-8 lg:py-0">
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .1, duration: .6 }} className="mb-7 flex flex-wrap items-center gap-3">
            <span className={`pill ${data.capabilities.youtubeData ? "pill-acid" : ""}`}><span className="live-dot" />{data.capabilities.youtubeData ? "YOUTUBE INDIA · LIVE" : "PRACTICE WORKSPACE"}</span>
            <span className="eyebrow text-muted">REGION IN / CATEGORY 28</span>
          </motion.div>
          <h1 className="display m-0 text-[clamp(3.7rem,7.2vw,7.6rem)] leading-[.86]">
            <span className="mask-line"><motion.span className="block" {...enter(.12)}>Trend to upload.</motion.span></span>
            <span className="mask-line pb-2"><motion.span className="block text-[#87928a]" {...enter(.22)}>While you sleep.</motion.span></span>
          </h1>
          <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .62, duration: .7 }} className="mb-8 mt-7 max-w-xl text-[15px] leading-7 text-[#a5afa8] sm:text-base">
            One autonomous control center for Indian tech storytelling. Discover a signal, write a six-scene brief, render the cut, publish with precision—then do it again tomorrow.
          </motion.p>
          <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .74, duration: .65 }} className="flex flex-wrap items-center gap-3">
            <button onClick={onStart} className="btn-primary !px-6 !py-3.5">Run pipeline now <ArrowUpRight size={17} /></button>
            <button onClick={onExplore} className="btn-secondary !px-5 !py-3">Open trending radar <ArrowDown size={15} /></button>
          </motion.div>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1, duration: .8 }} className="mt-12 grid max-w-xl grid-cols-3 border-t hairline pt-5">
            {[["10", "ranked signals"], [String(ready).padStart(2, "0"), "videos ready"], [String(uploaded).padStart(2, "0"), "published uploads"]].map(([value, label], index) => <div key={label} className={index ? "border-l hairline pl-5" : ""}><strong className="font-mono text-xl font-normal">{value}</strong><span className="mt-1 block text-[10px] uppercase tracking-wider text-muted">{label}</span></div>)}
          </motion.div>
        </motion.div>

        <motion.div initial={{ opacity: 0, x: 70, rotate: 9 }} animate={{ opacity: 1, x: 0, rotate: 4 }} transition={{ duration: reduced ? 0 : 1.1, delay: .25, ease: [0.16, 1, 0.3, 1] }} className="relative mx-auto hidden h-[610px] w-full max-w-[560px] sm:block">
          <motion.div style={reduced ? undefined : { scale: phoneScale, rotate: phoneRotate, y: phoneY, clipPath: clip }} className="panel glow absolute left-1/2 top-1/2 h-[560px] w-[330px] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-[34px] bg-[#0c110e] shadow-2xl">
            <div className="grid-bg absolute inset-0 opacity-40" />
            <div className="scanline absolute left-0 right-0 top-0 h-16 bg-gradient-to-b from-transparent via-[#c9ff4a]/[0.04] to-transparent" />
            <div className="relative flex h-full flex-col p-6">
              <div className="flex items-center justify-between"><span className="eyebrow text-[#c9ff4a]">SIGNAL 01 / 10</span><Radio size={15} className="text-[#c9ff4a]" /></div>
              <div className="relative mt-8 h-[235px] overflow-hidden rounded-3xl border border-[#c9ff4a]/20 bg-[#101712] p-5">
                <div className="spin-slow absolute -right-14 -top-12 size-52 rounded-full border border-dashed border-[#c9ff4a]/30" />
                <div className="absolute right-10 top-10 size-24 rounded-full border border-[#c9ff4a]/15" />
                <div className="absolute right-[76px] top-[76px] size-3 rounded-full bg-[#c9ff4a] shadow-[0_0_28px_#c9ff4a]" />
                <span className="eyebrow text-muted">TRENDING IN INDIA</span>
                <h2 className="display relative mt-5 max-w-[220px] text-[27px] leading-[1.03]">{topic?.title || "Choose your first technology brief"}</h2>
              </div>
              <div className="mt-5 flex items-end justify-between border-b hairline pb-4"><div><span className="eyebrow text-muted">SIGNAL STRENGTH</span><p className="m-0 mt-2 font-mono text-2xl">{topic ? formatViews(topic.viewCount) : "—"}</p></div><span className="text-[10px] uppercase tracking-wider text-muted">{data.capabilities.youtubeData ? "verified views" : "sample views"}</span></div>
              <div className="mt-auto">
                <div className="mb-3 flex items-center justify-between"><span className="eyebrow text-muted">{active ? active.stage : "PIPELINE STANDING BY"}</span><span className="font-mono text-[11px] text-[#c9ff4a]">{active?.progress || 0}%</span></div>
                <div className="flex gap-1.5">{[0,1,2,3,4,5].map((item) => <span key={item} className={`h-1 flex-1 rounded-full ${active && item < Math.ceil(active.progress / 17) ? "bg-[#c9ff4a]" : "bg-[#2b342d]"}`} />)}</div>
              </div>
            </div>
          </motion.div>

          <motion.div style={reduced ? undefined : { x: convergeOpposite }} className="panel absolute left-0 top-[15%] flex items-center gap-3 rounded-2xl p-3.5 shadow-xl">
            <span className="grid size-8 place-items-center rounded-xl bg-[#c9ff4a]/10 text-[#c9ff4a]"><Sparkles size={15} /></span><div><p className="m-0 text-[11px] font-semibold">Brief engineered</p><span className="font-mono text-[9px] text-muted">6 SCENES / 60 SEC</span></div>
          </motion.div>
          <motion.div style={reduced ? undefined : { x: convergeX }} className="panel absolute bottom-[18%] right-0 flex items-center gap-3 rounded-2xl p-3.5 shadow-xl">
            <span className="grid size-8 place-items-center rounded-xl bg-[#75dff3]/10 text-[#75dff3]"><Clapperboard size={15} /></span><div><p className="m-0 text-[11px] font-semibold">Vertical cut</p><span className="font-mono text-[9px] text-muted">H.264 / 9:16</span></div>
          </motion.div>
          <motion.div style={reduced ? undefined : { x: convergeOpposite, y: convergeX }} className="panel absolute bottom-[3%] left-[9%] flex items-center gap-2 rounded-full px-4 py-2.5 shadow-xl">
            {data.channel.connected ? <Check size={13} className="text-[#c9ff4a]" /> : <Upload size={13} className="text-muted" />}<span className="text-[10px] font-medium">{data.channel.connected ? data.channel.channelTitle : "YouTube ready to connect"}</span>
          </motion.div>
        </motion.div>
      </div>
      <div className="flex items-center justify-between border-t hairline pt-5"><span className="eyebrow text-muted">DISCOVER / GENERATE / PUBLISH / REPEAT</span><button onClick={onExplore} className="flex items-center gap-2 text-[10px] uppercase tracking-widest text-[#a5afa8] transition hover:text-[#c9ff4a]">Scroll to control <ArrowDown size={13} /></button></div>
    </div>
  </section>;
}
