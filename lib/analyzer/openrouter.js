/**
 * OpenRouter client.
 *
 * The key stays server-side. The model id is configurable so a reviewer can swap
 * models without touching the UI, and every brief records which model produced it.
 */
import { SYSTEM_PROMPT, buildUserPrompt } from "./prompt.js";
import { RawAnalysis } from "./schema.js";

const ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";
const TIMEOUT_MS = 25_000;

export const DEFAULT_MODEL = process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini";

export function isModelConfigured() {
  if (String(process.env.BRIEFREADY_FORCE_DETERMINISTIC).toLowerCase() === "true") return false;
  return Boolean(process.env.OPENROUTER_API_KEY);
}

/** Pulls the first JSON object out of a model reply, tolerating stray prose or code fences. */
export function extractJson(content) {
  if (typeof content !== "string") throw new Error("Model returned no text");
  let text = content.trim();
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) text = fence[1].trim();
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) throw new Error("Model reply contained no JSON object");
  return JSON.parse(text.slice(start, end + 1));
}

/**
 * Calls the model and validates the reply.
 * Throws on network failure, timeout, non-200 or schema violation - the caller falls back.
 */
export async function analyzeWithModel(requestText, { model = DEFAULT_MODEL } = {}) {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("OPENROUTER_API_KEY is not set");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://briefready.app",
        "X-Title": "BriefReady",
      },
      body: JSON.stringify({
        model,
        temperature: 0.1,
        max_tokens: 2200,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: buildUserPrompt(requestText) },
        ],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const body = await response.text().catch(() => "");
      throw new Error(`OpenRouter responded ${response.status}: ${body.slice(0, 180)}`);
    }

    const payload = await response.json();
    const content = payload?.choices?.[0]?.message?.content;
    console.log(content)
    const parsed = RawAnalysis.safeParse(extractJson(content));
    if (!parsed.success) {
      throw new Error(`Model reply failed schema validation: ${parsed.error.issues[0]?.message || "unknown"}`);
    }
    return { raw: parsed.data, model };
  } finally {
    clearTimeout(timer);
  }
}
