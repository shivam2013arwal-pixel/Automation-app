import { errorResponse } from "@/lib/server/http";
import { publishJobInBackground } from "@/lib/server/publisher";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: Context) {
  try {
    const { id } = await context.params;
    return NextResponse.json(await publishJobInBackground(id));
  } catch (error) {
    return errorResponse(error);
  }
}
