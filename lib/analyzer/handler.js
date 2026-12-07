/**
 * Framework-free request handling for POST /api/analyze.
 *
 * Keeping this out of the route file means the whole contract - validation,
 * rate limiting, error shapes - is unit tested without booting Next.js.
 */
import { analyzeRequest, validateRequestText } from "./index.js";

const buckets = new Map();
const WINDOW_MS = 60_000;
const LIMIT = 12;

function rateLimited(key) {
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || now - bucket.start > WINDOW_MS) {
    buckets.set(key, { start: now, count: 1 });
    return false;
  }
  bucket.count += 1;
  return bucket.count > LIMIT;
}

/** Test hook so a run of unit tests does not leak limiter state between cases. */
export function resetRateLimiter() {
  buckets.clear();
}

/**
 * @param {{text: unknown, ip?: string}} input
 * @returns {Promise<{status: number, body: object}>}
 */
export async function handleAnalyze({ text, ip = "local" }) {
  if (rateLimited(ip)) {
    return { status: 429, body: { ok: false, error: "Too many requests. Wait a minute and try again." } };
  }

  const problem = validateRequestText(text);
  if (problem) {
    return { status: 400, body: { ok: false, error: problem } };
  }

  try {
    const analysis = await analyzeRequest(text);
    // The request text is never logged or stored server-side.
    return { status: 200, body: { ok: true, analysis } };
  } catch (error) {
    console.error("analysis failed", error?.message);
    return {
      status: 500,
      body: { ok: false, error: "The analysis could not be completed. Try again, or shorten the request." },
    };
  }
}
