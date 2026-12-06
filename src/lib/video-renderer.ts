import { ArrayBufferTarget, Muxer } from "mp4-muxer";
import type { ScriptScene, VideoJob, VideoScript } from "@/lib/domain";

export interface RenderOptions {
  quality: "draft" | "standard";
  onProgress: (progress: number, stage: string) => void;
  signal?: AbortSignal;
}

const TAU = Math.PI * 2;
const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const ease = (value: number) => 1 - Math.pow(1 - clamp(value), 3);

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number) {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
      if (lines.length === maxLines - 1) break;
    } else line = next;
  }
  const consumed = lines.join(" ").split(/\s+/).filter(Boolean).length;
  const remaining = words.slice(consumed).join(" ");
  if (remaining && lines.length < maxLines) lines.push(remaining);
  if (lines.length === maxLines && ctx.measureText(lines[maxLines - 1]).width > maxWidth) {
    let last = lines[maxLines - 1];
    while (last.length > 2 && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
    lines[maxLines - 1] = `${last.trim()}…`;
  }
  return lines;
}

function drawOrbit(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, t: number, accent: string) {
  ctx.save();
  ctx.translate(x + size / 2, y + size / 2);
  for (let ring = 0; ring < 3; ring += 1) {
    ctx.strokeStyle = `${accent}${ring === 0 ? "aa" : "40"}`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, size * (0.17 + ring * 0.1), size * (0.09 + ring * 0.075), ring * 0.65 + t * 0.08, 0, TAU);
    ctx.stroke();
    const angle = t * (0.8 + ring * 0.22) + ring * 2.1;
    const rx = size * (0.17 + ring * 0.1);
    const ry = size * (0.09 + ring * 0.075);
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(Math.cos(angle) * rx, Math.sin(angle) * ry, 8 - ring, 0, TAU);
    ctx.fill();
  }
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 0.16);
  glow.addColorStop(0, accent);
  glow.addColorStop(1, `${accent}00`);
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.16, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#eef4e9";
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.045, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawChip(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, t: number, accent: string) {
  const center = size / 2;
  const chip = size * 0.42;
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = `${accent}55`;
  ctx.lineWidth = 3;
  for (let side = 0; side < 4; side += 1) {
    for (let pin = 0; pin < 5; pin += 1) {
      const p = (pin - 2) * chip * 0.16;
      ctx.beginPath();
      if (side < 2) {
        const sy = center + (side ? 1 : -1) * chip / 2;
        ctx.moveTo(center + p, sy);
        ctx.lineTo(center + p, sy + (side ? 1 : -1) * size * (0.09 + 0.015 * Math.sin(t * 2 + pin)));
      } else {
        const sx = center + (side === 3 ? 1 : -1) * chip / 2;
        ctx.moveTo(sx, center + p);
        ctx.lineTo(sx + (side === 3 ? 1 : -1) * size * (0.09 + 0.015 * Math.sin(t * 2 + pin)), center + p);
      }
      ctx.stroke();
    }
  }
  ctx.rotate(Math.sin(t * 0.5) * 0.025);
  roundedRect(ctx, center - chip / 2, center - chip / 2, chip, chip, 24);
  ctx.fillStyle = "#111917";
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = `${accent}18`;
  roundedRect(ctx, center - chip * 0.31, center - chip * 0.31, chip * 0.62, chip * 0.62, 14);
  ctx.fill();
  ctx.fillStyle = accent;
  ctx.font = `700 ${size * 0.07}px ui-monospace, monospace`;
  ctx.textAlign = "center";
  ctx.fillText("NPU", center, center + size * 0.025);
  ctx.restore();
}

function drawBars(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, t: number, accent: string) {
  const values = [0.36, 0.72, 0.52, 0.88, 0.64, 0.94];
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = "#ffffff18";
  ctx.lineWidth = 1;
  for (let row = 0; row < 5; row += 1) {
    const py = size * 0.12 + row * size * 0.17;
    ctx.beginPath(); ctx.moveTo(size * 0.08, py); ctx.lineTo(size * 0.92, py); ctx.stroke();
  }
  values.forEach((value, index) => {
    const width = size * 0.09;
    const px = size * 0.13 + index * size * 0.125;
    const animated = value * (0.82 + Math.sin(t * 0.8 + index) * 0.08);
    const height = size * 0.64 * animated;
    const gradient = ctx.createLinearGradient(0, size * 0.8 - height, 0, size * 0.8);
    gradient.addColorStop(0, accent);
    gradient.addColorStop(1, `${accent}15`);
    ctx.fillStyle = gradient;
    roundedRect(ctx, px, size * 0.8 - height, width, height, 8);
    ctx.fill();
  });
  ctx.restore();
}

function drawSignal(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, t: number, accent: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  for (let layer = 0; layer < 3; layer += 1) {
    ctx.strokeStyle = `${accent}${["ff", "70", "35"][layer]}`;
    ctx.beginPath();
    for (let point = 0; point <= 100; point += 1) {
      const px = size * (0.06 + point * 0.0088);
      const envelope = Math.sin(point / 100 * Math.PI);
      const py = size / 2 + Math.sin(point * 0.24 + t * 2.2 + layer) * size * 0.17 * envelope + Math.sin(point * 0.07 - t) * size * 0.06 + layer * 8;
      if (!point) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawStack(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, t: number, accent: string) {
  ctx.save();
  ctx.translate(x + size / 2, y + size / 2);
  ctx.rotate(-0.07 + Math.sin(t * 0.5) * 0.02);
  for (let layer = 4; layer >= 0; layer -= 1) {
    const offset = (layer - 2) * size * 0.09;
    const width = size * (0.62 - Math.abs(layer - 2) * 0.035);
    ctx.fillStyle = layer === 2 ? `${accent}cc` : `rgba(20,29,27,${0.96 - layer * 0.04})`;
    ctx.strokeStyle = layer === 2 ? accent : `${accent}45`;
    ctx.lineWidth = 2;
    roundedRect(ctx, -width / 2, offset - size * 0.065, width, size * 0.13, 16);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = layer === 2 ? "#10150e" : `${accent}aa`;
    roundedRect(ctx, -width * 0.36, offset - 3, width * (0.3 + layer * 0.07), 6, 3);
    ctx.fill();
  }
  ctx.restore();
}

function drawRocket(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, t: number, accent: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = `${accent}45`;
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 16]);
  ctx.beginPath();
  ctx.moveTo(size * 0.12, size * 0.83);
  ctx.bezierCurveTo(size * 0.36, size * 0.78, size * 0.44, size * 0.24, size * 0.86, size * 0.16);
  ctx.stroke();
  ctx.setLineDash([]);
  const p = (t * 0.07) % 1;
  const px = size * (0.15 + p * 0.68);
  const py = size * (0.8 - p * 0.61 + Math.sin(p * Math.PI) * 0.12);
  ctx.translate(px, py);
  ctx.rotate(0.7);
  ctx.fillStyle = accent;
  ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(17, 18); ctx.lineTo(0, 11); ctx.lineTo(-17, 18); ctx.closePath(); ctx.fill();
  ctx.fillStyle = `${accent}55`;
  ctx.beginPath(); ctx.moveTo(-8, 17); ctx.lineTo(0, 48 + Math.sin(t * 5) * 9); ctx.lineTo(8, 17); ctx.fill();
  ctx.restore();
}

const visualDrawers = { orbit: drawOrbit, chip: drawChip, bars: drawBars, signal: drawSignal, stack: drawStack, rocket: drawRocket };

export function drawScriptFrame(ctx: CanvasRenderingContext2D, script: VideoScript, seconds: number, duration: number, width: number, height: number) {
  const sceneDuration = duration / script.scenes.length;
  const sceneIndex = Math.min(script.scenes.length - 1, Math.floor(seconds / sceneDuration));
  const scene = script.scenes[sceneIndex] as ScriptScene;
  const localTime = seconds - sceneIndex * sceneDuration;
  const enter = ease(localTime / 0.7);
  const exit = 1 - ease((localTime - sceneDuration + 0.45) / 0.45);
  const opacity = Math.min(enter, exit);
  const scale = width / 720;
  const accent = scene.accent;

  ctx.save();
  ctx.fillStyle = "#070b0a";
  ctx.fillRect(0, 0, width, height);
  const background = ctx.createRadialGradient(width * 0.82, height * 0.15, 0, width * 0.82, height * 0.15, width * 0.85);
  background.addColorStop(0, `${accent}24`);
  background.addColorStop(0.55, `${accent}08`);
  background.addColorStop(1, "#070b0a00");
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = "#ffffff08";
  ctx.lineWidth = 1;
  const grid = 48 * scale;
  for (let x = 0; x < width; x += grid) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke(); }
  for (let y = 0; y < height; y += grid) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke(); }

  ctx.globalAlpha = opacity;
  ctx.translate((1 - enter) * 30 * scale, (1 - enter) * 40 * scale);
  ctx.fillStyle = accent;
  ctx.font = `700 ${17 * scale}px ui-monospace, monospace`;
  ctx.textAlign = "left";
  ctx.fillText("AUTO VIDEO PILOT  /  TECH BRIEF", 56 * scale, 82 * scale);
  ctx.textAlign = "right";
  ctx.fillStyle = "#a0aaa4";
  ctx.fillText(`${String(sceneIndex + 1).padStart(2, "0")} / ${String(script.scenes.length).padStart(2, "0")}`, width - 56 * scale, 82 * scale);

  ctx.textAlign = "left";
  ctx.fillStyle = "#f0f5ee";
  ctx.font = `650 ${54 * scale}px Arial, sans-serif`;
  const titleLines = wrapText(ctx, scene.heading, width - 112 * scale, 2);
  titleLines.forEach((line, index) => ctx.fillText(line, 56 * scale, (174 + index * 62) * scale));

  const visualSize = 550 * scale;
  visualDrawers[scene.visual](ctx, (width - visualSize) / 2, 300 * scale, visualSize, seconds, accent);

  ctx.font = `400 ${31 * scale}px Arial, sans-serif`;
  const captionLines = wrapText(ctx, scene.caption, width - 128 * scale, 4);
  const boxHeight = Math.max(190, 94 + captionLines.length * 45) * scale;
  const boxY = height - 210 * scale - boxHeight;
  ctx.fillStyle = "#111815e8";
  roundedRect(ctx, 48 * scale, boxY, width - 96 * scale, boxHeight, 28 * scale);
  ctx.fill();
  ctx.strokeStyle = `${accent}40`;
  ctx.lineWidth = 2 * scale;
  ctx.stroke();
  ctx.fillStyle = accent;
  roundedRect(ctx, 76 * scale, boxY + 35 * scale, 6 * scale, boxHeight - 70 * scale, 3 * scale);
  ctx.fill();
  ctx.fillStyle = "#e8eee8";
  captionLines.forEach((line, index) => ctx.fillText(line, 106 * scale, boxY + (76 + index * 45) * scale));

  const timelineY = height - 116 * scale;
  const gap = 8 * scale;
  const segmentWidth = (width - 112 * scale - gap * (script.scenes.length - 1)) / script.scenes.length;
  script.scenes.forEach((_, index) => {
    ctx.fillStyle = index < sceneIndex ? "#718078" : "#26302b";
    roundedRect(ctx, 56 * scale + index * (segmentWidth + gap), timelineY, segmentWidth, 5 * scale, 3 * scale); ctx.fill();
    if (index === sceneIndex) {
      ctx.fillStyle = accent;
      roundedRect(ctx, 56 * scale + index * (segmentWidth + gap), timelineY, segmentWidth * clamp(localTime / sceneDuration), 5 * scale, 3 * scale); ctx.fill();
    }
  });
  ctx.fillStyle = "#7e8b83";
  ctx.font = `500 ${16 * scale}px ui-monospace, monospace`;
  ctx.fillText(`${Math.floor(seconds).toString().padStart(2, "0")} SEC  /  ${duration} SEC`, 56 * scale, height - 67 * scale);
  ctx.textAlign = "right";
  ctx.fillText("CAPTIONED EXPLAINER", width - 56 * scale, height - 67 * scale);
  ctx.restore();
}

function throwIfAborted(signal?: AbortSignal) {
  if (signal?.aborted) throw new DOMException("Rendering cancelled", "AbortError");
}

async function encodeMp4(job: VideoJob, script: VideoScript, options: RenderOptions): Promise<Blob> {
  const width = options.quality === "draft" ? 540 : 720;
  const height = options.quality === "draft" ? 960 : 1280;
  const fps = options.quality === "draft" ? 15 : 24;
  const codec = options.quality === "draft" ? "avc1.42001e" : "avc1.42001f";
  const config: VideoEncoderConfig = { codec, width, height, bitrate: options.quality === "draft" ? 1_200_000 : 2_200_000, framerate: fps, latencyMode: "quality", avc: { format: "avc" } };
  const support = await VideoEncoder.isConfigSupported(config);
  if (!support.supported) throw new Error("H.264 encoding is not supported by this browser.");
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw new Error("Could not create the rendering canvas.");
  const target = new ArrayBufferTarget();
  const muxer = new Muxer({ target, video: { codec: "avc", width, height, frameRate: fps }, fastStart: "in-memory", firstTimestampBehavior: "strict" });
  let encoderError: Error | null = null;
  const encoder = new VideoEncoder({
    output: (chunk, metadata) => muxer.addVideoChunk(chunk, metadata),
    error: (error) => { encoderError = error; },
  });
  encoder.configure(config);
  const totalFrames = Math.round(job.duration * fps);
  try {
    for (let frameIndex = 0; frameIndex < totalFrames; frameIndex += 1) {
      throwIfAborted(options.signal);
      if (encoderError) throw encoderError;
      while (encoder.encodeQueueSize > 3) {
        throwIfAborted(options.signal);
        await new Promise((resolve) => setTimeout(resolve, 4));
      }
      const seconds = frameIndex / fps;
      drawScriptFrame(ctx, script, seconds, job.duration, width, height);
      const frame = new VideoFrame(canvas, { timestamp: Math.round(frameIndex * 1_000_000 / fps), duration: Math.round(1_000_000 / fps) });
      encoder.encode(frame, { keyFrame: frameIndex % (fps * 2) === 0 });
      frame.close();
      if (frameIndex % Math.max(1, Math.round(fps / 2)) === 0) {
        const percent = 8 + Math.round(frameIndex / totalFrames * 82);
        const scene = Math.min(script.scenes.length, Math.floor(seconds / (job.duration / script.scenes.length)) + 1);
        options.onProgress(percent, `Encoding scene ${scene} of ${script.scenes.length} · ${Math.round(seconds)}s / ${job.duration}s`);
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
    }
    options.onProgress(92, "Finalizing H.264 stream");
    await encoder.flush();
    if (encoderError) throw encoderError;
    muxer.finalize();
    options.onProgress(96, "MP4 finalized · saving to workspace");
    return new Blob([target.buffer], { type: "video/mp4" });
  } finally {
    if (encoder.state !== "closed") encoder.close();
  }
}

async function recordRealtime(job: VideoJob, script: VideoScript, options: RenderOptions): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = 540; canvas.height = 960;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx || !canvas.captureStream || typeof MediaRecorder === "undefined") throw new Error("This browser cannot render video. Use the WhatsApp provider instead.");
  const stream = canvas.captureStream(15);
  const mimeType = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].find((type) => MediaRecorder.isTypeSupported(type)) || "video/webm";
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 1_400_000 });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
  return new Promise<Blob>((resolve, reject) => {
    const start = performance.now();
    let animation = 0;
    const stop = () => {
      cancelAnimationFrame(animation);
      stream.getTracks().forEach((track) => track.stop());
      if (recorder.state !== "inactive") recorder.stop();
    };
    recorder.onerror = () => { stop(); reject(new Error("MediaRecorder failed during compatibility rendering.")); };
    recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
    const abort = () => { stop(); reject(new DOMException("Rendering cancelled", "AbortError")); };
    options.signal?.addEventListener("abort", abort, { once: true });
    const tick = (now: number) => {
      const seconds = Math.min(job.duration, (now - start) / 1000);
      drawScriptFrame(ctx, script, seconds, job.duration, canvas.width, canvas.height);
      options.onProgress(8 + Math.round(seconds / job.duration * 86), `Compatibility render · real time ${Math.floor(seconds)}s / ${job.duration}s`);
      if (seconds >= job.duration) { stop(); return; }
      animation = requestAnimationFrame(tick);
    };
    recorder.start(1000);
    animation = requestAnimationFrame(tick);
  });
}

export async function renderLocalVideo(job: VideoJob, options: RenderOptions) {
  if (!job.script) throw new Error("This job has no script to render.");
  options.onProgress(5, "Preparing six-scene storyboard");
  const webCodecsAvailable = typeof VideoEncoder !== "undefined" && typeof VideoFrame !== "undefined";
  if (webCodecsAvailable) {
    try {
      return await encodeMp4(job, job.script, options);
    } catch (error) {
      if (options.signal?.aborted) throw error;
      console.warn("WebCodecs render failed; using real-time MediaRecorder fallback.", error);
      options.onProgress(5, "Hardware encoder unavailable · switching to compatibility mode");
    }
  }
  return recordRealtime(job, job.script, options);
}
