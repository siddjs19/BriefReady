import assert from "node:assert/strict";
import test from "node:test";

import { locateEvidence, normalizeText, splitSegments } from "../lib/analyzer/text.js";
import { deterministicAnalyze } from "../lib/analyzer/fallback.js";
import { finalizeAnalysis } from "../lib/analyzer/finalize.js";
import { analyzeRequest, validateRequestText, MAX_REQUEST_CHARS } from "../lib/analyzer/index.js";
import { buildBriefMarkdown, deriveChecklist } from "../lib/brief.js";
import { SAMPLE_REQUESTS } from "../lib/samples.js";

const meta = { engine: "deterministic", model: null, warnings: [], durationMs: 1 };

test("evidence lookup finds an exact phrase and returns source offsets", () => {
  const source = "Hi, we need a modern website for our bakery, quickly.";
  const hit = locateEvidence(source, "a modern website");
  assert.ok(hit);
  assert.equal(hit.verified, true);
  assert.equal(source.slice(hit.start, hit.end), "a modern website");
});

test("evidence lookup tolerates smart quotes, casing and whitespace", () => {
  const source = "We want it to look professional   and clean.";
  const hit = locateEvidence(source, "look professional and clean");
  assert.ok(hit);
  assert.equal(hit.verified, true);
});

test("evidence lookup reports a miss instead of inventing a match", () => {
  const hit = locateEvidence("We need a bakery website.", "an online shop with payments");
  assert.equal(hit, null);
});

test("sentence splitting keeps 'Rs. 60,000' together", () => {
  const segments = splitSegments("Fixed budget of Rs. 60,000, paid upfront. Thanks.");
  assert.equal(segments[0].text, "Fixed budget of Rs. 60,000, paid upfront.");
});

test("a confirmed point whose quote is not in the request is downgraded", () => {
  const source = "We need a bakery website with a menu page.";
  const raw = {
    requirements: [
      { type: "deliverable", text: "Online payments", status: "confirmed", evidence: "accept credit cards", note: null },
    ],
    questions: [],
  };
  const out = finalizeAnalysis(raw, source, meta);
  assert.equal(out.requirements[0].status, "unclear");
  assert.equal(out.requirements[0].evidenceVerified, false);
  assert.match(out.requirements[0].note, /could not be found/i);
});

test("a confirmed point with a real quote stays confirmed", () => {
  const source = "We need a bakery website with a menu page.";
  const raw = {
    requirements: [
      { type: "deliverable", text: "Bakery website", status: "confirmed", evidence: "bakery website", note: null },
    ],
    questions: [],
  };
  const out = finalizeAnalysis(raw, source, meta);
  assert.equal(out.requirements[0].status, "confirmed");
  assert.equal(out.requirements[0].evidenceVerified, true);
});

test("vague wording is labelled unclear and the term is captured", () => {
  const result = deterministicAnalyze(SAMPLE_REQUESTS[0].text);
  const modern = result.requirements.find((r) => /modern/i.test(r.text));
  assert.ok(modern, "expected the 'modern website' point");
  assert.equal(modern.status, "unclear");
  assert.ok(modern.vagueTerms.includes("modern"));
});

test("a request that never states a deadline reports it as a missing decision", () => {
  const result = deterministicAnalyze("We need a Shopify store with 5 products and a checkout flow.");
  const deadline = result.requirements.find((r) => r.status === "missing" && /deadline/i.test(r.text));
  assert.ok(deadline, "expected a missing Delivery deadline point");
  assert.equal(deadline.evidence, null);
});

test("a deadline that is stated is not reported as missing", () => {
  const result = deterministicAnalyze("Please build a 4-page site by 20 March. Budget is Rs. 50,000.");
  assert.equal(result.requirements.filter((r) => r.status === "missing" && /deadline/i.test(r.text)).length, 0);
});

test("every confirmed or unclear point carries a verbatim quote", async () => {
  for (const sample of SAMPLE_REQUESTS) {
    const analysis = await analyzeRequest(sample.text);
    for (const req of analysis.requirements) {
      if (req.status === "missing") continue;
      assert.ok(req.evidence, `missing evidence on ${req.id} in ${sample.id}`);
      assert.ok(
        normalizeText(sample.text).includes(normalizeText(req.evidence)),
        `evidence not found in source for ${sample.id}: ${req.evidence}`
      );
      assert.equal(req.evidenceVerified, true);
    }
  }
});

test("the deterministic engine is stable across runs", async () => {
  const a = await analyzeRequest(SAMPLE_REQUESTS[1].text);
  const b = await analyzeRequest(SAMPLE_REQUESTS[1].text);
  assert.deepEqual(
    a.requirements.map((r) => [r.id, r.text, r.status]),
    b.requirements.map((r) => [r.id, r.text, r.status])
  );
  assert.equal(a.meta.engine, "deterministic");
});

test("the brief marks unresolved items as TBC and never hides the questions", async () => {
  const analysis = await analyzeRequest(SAMPLE_REQUESTS[2].text);
  const markdown = buildBriefMarkdown(analysis);
  assert.match(markdown, /TBC/);
  assert.match(markdown, /Questions for the client/);
  assert.match(markdown, /Client wording/);
  const rows = deriveChecklist(analysis.requirements);
  assert.ok(rows.length > 0);
  assert.ok(rows.some((r) => r.status === "tbc"));
});

test("request validation rejects empty, tiny and oversized input", () => {
  assert.ok(validateRequestText(""));
  assert.ok(validateRequestText("too short"));
  assert.ok(validateRequestText("x".repeat(MAX_REQUEST_CHARS + 1)));
  assert.equal(validateRequestText("We need a website for our bakery with a menu page."), null);
});
