import assert from "node:assert/strict";
import test from "node:test";

import { handleAnalyze, resetRateLimiter } from "../lib/analyzer/handler.js";
import { SAMPLE_REQUESTS } from "../lib/samples.js";

test("a valid request returns a complete analysis", async () => {
  resetRateLimiter();
  const { status, body } = await handleAnalyze({ text: SAMPLE_REQUESTS[0].text, ip: "a" });
  assert.equal(status, 200);
  assert.equal(body.ok, true);
  assert.ok(body.analysis.requirements.length > 0);
  assert.ok(body.analysis.questions.length > 0);
  assert.equal(body.analysis.source.text, SAMPLE_REQUESTS[0].text);
  assert.equal(body.analysis.meta.engine, "deterministic");
  assert.ok(body.analysis.stats.evidenceVerified > 0);
});

test("a short body is rejected with 400", async () => {
  resetRateLimiter();
  const { status, body } = await handleAnalyze({ text: "hi", ip: "b" });
  assert.equal(status, 400);
  assert.equal(body.ok, false);
  assert.match(body.error, /too short/i);
});

test("a non-string body is rejected with 400", async () => {
  resetRateLimiter();
  const { status } = await handleAnalyze({ text: null, ip: "c" });
  assert.equal(status, 400);
});

test("the limiter stops a burst from one client", async () => {
  resetRateLimiter();
  const results = [];
  for (let i = 0; i < 14; i += 1) {
    results.push((await handleAnalyze({ text: SAMPLE_REQUESTS[0].text, ip: "burst" })).status);
  }
  assert.ok(results.includes(429), "expected a 429 inside the burst");
  assert.equal(results.filter((s) => s === 200).length, 12);
});
