/**
 * Model client. Provider-agnostic: OpenRouter, Groq, or any OpenAI-compatible
 * chat completions endpoint, chosen by environment variables.
 *
 *   LLM_BASE_URL   https://openrouter.ai/api/v1  |  https://api.groq.com/openai/v1
 *   LLM_API_KEY    the provider key
 *   LLM_MODELS     comma-separated fallback chain, first one wins
 *   LLM_REASONING_EFFORT   optional: low | medium | high
 *   LLM_TIMEOUT_MS optional per-call budget, default 60000
 *
 * OPENROUTER_* variables still work as a fallback, so switching back is env only.
 */
import { SYSTEM_PROMPT, buildUserPrompt } from "./prompt.js";
import { RawAnalysis } from "./schema.js";

const RETRY_STATUS = new Set([429, 500, 502, 503, 504]);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const DEFAULT_TIMEOUT_MS = 60_000;

const FALLBACK_MODEL = "openai/gpt-oss-120b";

function readModels() {
  return (
    process.env.LLM_MODELS ||
    process.env.OPENROUTER_MODELS ||
    process.env.OPENROUTER_MODEL ||
    FALLBACK_MODEL
  )
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
}

export const MODELS = readModels();
export const DEFAULT_MODEL = MODELS[0];

export function providerConfig() {
  return {
    baseUrl: (process.env.LLM_BASE_URL || "https://openrouter.ai/api/v1").replace(/\/$/, ""),
    key: process.env.LLM_API_KEY || process.env.OPENROUTER_API_KEY || "",
    models: readModels(),
  };
}

export function isModelConfigured() {
  if (String(process.env.BRIEFREADY_FORCE_DETERMINISTIC).toLowerCase() === "true") return false;
  return Boolean(providerConfig().key);
}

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

async function callOnce(requestText, model, timeoutMs) {
  const { baseUrl, key } = providerConfig();
  const isOpenRouter = baseUrl.includes("openrouter.ai");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const body = {
    model,
    temperature: 0.1,
    max_tokens: 1200,
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: buildUserPrompt(requestText) },
    ],
  };
  if (process.env.LLM_REASONING_EFFORT) body.reasoning_effort = process.env.LLM_REASONING_EFFORT;

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        ...(isOpenRouter ? { "HTTP-Referer": "https://briefready.app", "X-Title": "BriefReady" } : {}),
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!response.ok) {
      const text = await response.text().catch(() => "");
      const error = new Error(`${isOpenRouter ? "OpenRouter" : "Provider"} responded ${response.status}: ${text.slice(0, 140)}`);
      error.retryable = RETRY_STATUS.has(response.status);
      throw error;
    }

    const payload = await response.json();
    const choice = payload?.choices?.[0];
    const content = choice?.message?.content;

    if (typeof content !== "string" || content.trim() === "") {
      const reasoning = payload?.usage?.completion_tokens_details?.reasoning_tokens;
      throw new Error(
        `no text (finish_reason: ${choice?.finish_reason}` +
          (reasoning ? `, ${reasoning} tokens went to reasoning` : "") +
          ")"
      );
    }

    const parsed = RawAnalysis.safeParse(extractJson(content));
    if (!parsed.success) throw new Error(`schema: ${parsed.error.issues?.[0]?.message || "unknown"}`);
    return { raw: parsed.data, model };
  } catch (error) {
    if (error?.name === "AbortError") throw new Error(`no reply within ${Math.round(timeoutMs / 1000)}s`);
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export async function analyzeWithModel(requestText, { models, timeoutMs } = {}) {
  const { models: configured } = providerConfig();
  const chain = models || configured;
  const budget =
    Number(process.env.LLM_TIMEOUT_MS) || Number(process.env.OPENROUTER_TIMEOUT_MS) || timeoutMs || DEFAULT_TIMEOUT_MS;
  const failures = [];

  for (const model of chain) {
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        return await callOnce(requestText, model, budget);
      } catch (error) {
        failures.push(`${model}: ${error.message}`);
        if (!error.retryable || attempt === 3) break;
        await sleep(attempt === 1 ? 800 : 2000);
      }
    }
  }

  throw new Error(failures[0] || "every model in the chain failed");
}
