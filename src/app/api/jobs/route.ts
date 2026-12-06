import { errorResponse, requiredString } from "@/lib/server/http";
import { createVideoJob } from "@/lib/server/jobs";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json() as Record<string, unknown>;
    const result = await createVideoJob({
      topic: requiredString(body.topic, "Topic", 500),
      topicExternalId: typeof body.topicExternalId === "string" ? body.topicExternalId : null,
      language: typeof body.language === "string" ? body.language : "Hinglish",
      duration: typeof body.duration === "number" ? body.duration : 60,
      provider: body.provider as "local" | "hyv" | "cloud" | undefined,
      autoUpload: Boolean(body.autoUpload),
    });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
