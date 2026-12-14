/**
 * Entry point for the analysis service.
 *
 * Order of operations:
 *   1. If a key is configured, ask the model through OpenRouter.
 *   2. If the call fails, times out or returns a reply that breaks the schema,
 *      fall back to the deterministic engine and say so in meta.warnings.
 *   3. Both paths pass through finalizeAnalysis, so evidence checks are identical.
 */
import { deterministicAnalyze } from "./fallback.js";
import { finalizeAnalysis } from "./finalize.js";
import { analyzeWithModel, isModelConfigured } from "./openrouter.js";
import { mergeRaw } from "./merge.js";

export const MAX_REQUEST_CHARS = 8000;
export const MIN_REQUEST_CHARS = 20;

export function validateRequestText(value) {
  if (typeof value !== "string") return "Send the request as text.";
  const text = value.trim();
  if (text.length < MIN_REQUEST_CHARS) return `The request is too short to analyse (minimum ${MIN_REQUEST_CHARS} characters).`;
  if (text.length > MAX_REQUEST_CHARS) return `The request is too long (maximum ${MAX_REQUEST_CHARS} characters).`;
  return null;
}

export async function analyzeRequest(text, options = {}) {
  const started = Date.now();
  const sourceText = text.trim();
  const warnings = [];

  const engineRaw = deterministicAnalyze(sourceText);   // always, ~50 ms

  if (isModelConfigured()) {
    try {
      const { raw: modelRaw, model } = await analyzeWithModel(sourceText, options);
      const merged = mergeRaw(engineRaw, modelRaw, sourceText);
      return finalizeAnalysis(merged, sourceText, {
        engine: "openrouter",
        mode: "hybrid",
        model,
        warnings,
        durationMs: Date.now() - started,
      });
    } catch (error) {
      warnings.push(
        `The model call did not produce a usable reply (${error.message}). This brief was produced by the built-in rule engine instead.`
      );
    }
  }

  return finalizeAnalysis(engineRaw, sourceText, {
    engine: "deterministic",
    model: null,
    warnings,
    durationMs: Date.now() - started,
  });
}
