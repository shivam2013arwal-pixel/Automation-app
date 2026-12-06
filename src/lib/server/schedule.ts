import "server-only";
import { db } from "@/db";
import { schedules } from "@/db/schema";
import { DEFAULT_WORKSPACE } from "@/lib/constants";
import { eq } from "drizzle-orm";

const dateFormatter = (timeZone: string) => new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
const dateTimeFormatter = (timeZone: string) => new Intl.DateTimeFormat("en-US", {
  timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
});

function dateParts(date: Date, timeZone: string) {
  const parts = Object.fromEntries(dateTimeFormatter(timeZone).formatToParts(date).map((part) => [part.type, part.value]));
  return { year: Number(parts.year), month: Number(parts.month), day: Number(parts.day), hour: Number(parts.hour), minute: Number(parts.minute), second: Number(parts.second) };
}

function localDateString(date: Date, timeZone: string) {
  return dateFormatter(timeZone).format(date);
}

function zonedDate(localDate: string, time: string, timeZone: string) {
  const [year, month, day] = localDate.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const desired = Date.UTC(year, month - 1, day, hour, minute, 0);
  let result = new Date(desired);
  for (let index = 0; index < 2; index += 1) {
    const actual = dateParts(result, timeZone);
    const represented = Date.UTC(actual.year, actual.month - 1, actual.day, actual.hour, actual.minute, actual.second);
    result = new Date(desired + (desired - represented));
  }
  return result;
}

export function calculateNextRun(time: string, timeZone: string, frequency: string, from = new Date()) {
  const safeZone = (() => { try { new Intl.DateTimeFormat("en", { timeZone }).format(); return timeZone; } catch { return "Asia/Kolkata"; } })();
  const today = localDateString(from, safeZone);
  for (let offset = 0; offset < 10; offset += 1) {
    const probe = new Date(`${today}T12:00:00.000Z`);
    probe.setUTCDate(probe.getUTCDate() + offset);
    const localDate = localDateString(probe, safeZone);
    const candidate = zonedDate(localDate, time, safeZone);
    const weekday = Number(new Intl.DateTimeFormat("en-US", { timeZone: safeZone, weekday: "short" }).format(candidate) === "Sat" || new Intl.DateTimeFormat("en-US", { timeZone: safeZone, weekday: "short" }).format(candidate) === "Sun");
    if (candidate > from && (frequency !== "weekdays" || !weekday)) return candidate;
  }
  return new Date(from.getTime() + 86_400_000);
}

export async function ensureSchedule() {
  const existing = await db.select().from(schedules).where(eq(schedules.id, DEFAULT_WORKSPACE)).limit(1);
  if (existing[0]) return existing[0];
  const nextRunAt = calculateNextRun("10:00", "Asia/Kolkata", "daily");
  const inserted = await db.insert(schedules).values({ id: DEFAULT_WORKSPACE, nextRunAt }).onConflictDoNothing().returning();
  if (inserted[0]) return inserted[0];
  return (await db.select().from(schedules).where(eq(schedules.id, DEFAULT_WORKSPACE)).limit(1))[0];
}
