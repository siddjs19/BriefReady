import { NextResponse } from "next/server";
import { isModelConfigured } from "@/lib/analyzer/openrouter.js";
import { DEFAULT_MODEL } from "@/lib/analyzer/openrouter.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    ok: true,
    status: "up",
    modelConfigured: isModelConfigured(),
    model: isModelConfigured() ? DEFAULT_MODEL : null,
    engine: isModelConfigured() ? "openrouter" : "deterministic",
  });
}
