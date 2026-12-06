import { errorResponse } from "@/lib/server/http";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { zipSync } from "fflate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function sourceFiles(directory: string, root = directory): Promise<Array<{ absolute: string; relative: string }>> {
  const entries = await readdir(directory, { withFileTypes: true });
  const files: Array<{ absolute: string; relative: string }> = [];
  for (const entry of entries) {
    if (["build", ".dart_tool", ".idea", ".git"].includes(entry.name)) continue;
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await sourceFiles(absolute, root));
    else files.push({ absolute, relative: path.relative(root, absolute).replaceAll(path.sep, "/") });
  }
  return files;
}

export async function GET(request: NextRequest) {
  try {
    const root = path.join(process.cwd(), "flutter_app");
    const files = await sourceFiles(root);
    const requested = request.nextUrl.searchParams.get("file");
    if (requested) {
      const file = files.find((item) => item.relative === requested);
      if (!file) return NextResponse.json({ error: "Source file not found." }, { status: 404 });
      return new NextResponse(await readFile(file.absolute), { headers: { "Content-Type": "text/plain; charset=utf-8", "Content-Disposition": `inline; filename="${path.basename(requested)}"` } });
    }
    const archive: Record<string, Uint8Array> = {};
    for (const file of files) archive[`auto_video_pilot/${file.relative}`] = new Uint8Array(await readFile(file.absolute));
    const zipped = zipSync(archive, { level: 6 });
    return new NextResponse(Buffer.from(zipped), { headers: { "Content-Type": "application/zip", "Content-Disposition": "attachment; filename=auto-video-pilot-flutter.zip", "Content-Length": String(zipped.length) } });
  } catch (error) {
    return errorResponse(error, 500);
  }
}
