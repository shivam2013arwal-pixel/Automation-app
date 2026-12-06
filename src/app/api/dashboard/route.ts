import { getDashboardData } from "@/lib/server/dashboard";
import { errorResponse } from "@/lib/server/http";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json(await getDashboardData());
  } catch (error) {
    return errorResponse(error, 500);
  }
}
