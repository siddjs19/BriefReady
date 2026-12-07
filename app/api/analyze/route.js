import { NextResponse } from "next/server";
import { handleAnalyze } from "@/lib/analyzer/handler.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local";

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Send a JSON body with a 'text' field." },
      { status: 400 }
    );
  }

  const { status, body: payload } = await handleAnalyze({ text: body?.text, ip });
  return NextResponse.json(payload, { status, headers: { "Cache-Control": "no-store" } });
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    endpoint: "/api/analyze",
    method: "POST",
    body: { text: "string" },
  });
}
