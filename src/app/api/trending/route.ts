import { errorResponse } from "@/lib/server/http";
import { listTrends, refreshTrends } from "@/lib/server/trends";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json({ topics: await listTrends() });
  } catch (error) {
    return errorResponse(error, 500);
  }
}

export async function POST() {
  try {
    const result = await refreshTrends();
    return NextResponse.json({ ...result, topics: await listTrends() });
  } catch (error) {
    return errorResponse(error, 502);
  }
}
