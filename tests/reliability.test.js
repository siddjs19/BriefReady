import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { analyzeRequest, validateRequestText, MAX_REQUEST_CHARS } from "../lib/analyzer/index.js";
import { normalizeText } from "../lib/analyzer/text.js";
import { deriveChecklist } from "../lib/brief.js";
import { SAMPLE_REQUESTS } from "../lib/samples.js";

function allFiles(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) allFiles(path, out);
    else if (entry.name.endsWith(".js")) out.push(path);
  }
  return out;
}

test("client request text is never rendered as HTML", () => {
  const files = [...allFiles("components"), ...allFiles("lib"), ...allFiles("app")];
  assert.ok(files.length > 10);
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    assert.ok(!source.includes("dangerouslySetInnerHTML"), `${file} uses dangerouslySetInnerHTML`);
    assert.ok(!/\.innerHTML\s*=/.test(source), `${file} assigns innerHTML`);
  }
});

test("a request containing markup is returned verbatim, not executed", async () => {
  const text = 'Hi, we need a <script>alert(1)</script> website for our bakery with 5 pages. Budget is Rs 20,000.';
  const analysis = await analyzeRequest(text);
  assert.equal(analysis.source.text, text);
  assert.ok(analysis.requirements.every((r) => !r.evidence || text.includes(r.evidence)));
});

test("Devanagari, emoji and mixed scripts do not break the analyser", async () => {
  const text = "नमस्ते, हमें एक वेबसाइट चाहिए 🎂 with a menu page and a contact form. Deadline: 12 Feb 2027.";
  const analysis = await analyzeRequest(text);
  assert.ok(analysis.requirements.length > 0);
  assert.ok(analysis.project);
  for (const req of analysis.requirements) {
    if (!req.evidenceRange) continue;
    assert.ok(req.evidenceRange.end <= text.length);
  }
});

test("CRLF line endings keep evidence offsets aligned", async () => {
  const text = "Hello,\r\n\r\nWe need a website for our bakery with a menu page.\r\nBudget is Rs 25,000.\r\n";
  const analysis = await analyzeRequest(text);
  for (const req of analysis.requirements) {
    if (!req.evidence) continue;
    assert.ok(req.evidenceRange, `no range for ${req.text}`);
    const slice = text.slice(req.evidenceRange.start, req.evidenceRange.end);
    assert.equal(normalizeText(slice), normalizeText(req.evidence));
  }
});

test("evidence ranges never overlap and stay inside the source", async () => {
  for (const sample of SAMPLE_REQUESTS) {
    const analysis = await analyzeRequest(sample.text);
    const ranges = analysis.requirements
      .filter((r) => r.evidenceRange)
      .map((r) => r.evidenceRange)
      .sort((a, b) => a.start - b.start);
    let lastEnd = -1;
    for (const range of ranges) {
      assert.ok(range.start >= lastEnd, "ranges overlap");
      assert.ok(range.end <= sample.text.length, "range past end of source");
      lastEnd = range.end;
    }
  }
});

test("repeated sentences are not duplicated as separate points", async () => {
  const text =
    "We need a booking form. We need a booking form. We need a booking form. Budget is Rs 10,000 for the whole build.";
  const analysis = await analyzeRequest(text);
  const booking = analysis.requirements.filter((r) => /booking form/i.test(r.text));
  assert.equal(booking.length, 1);
});

test("questions are unique and capped at ten", async () => {
  for (const sample of SAMPLE_REQUESTS) {
    const analysis = await analyzeRequest(sample.text);
    assert.ok(analysis.questions.length <= 10);
    const seen = new Set(analysis.questions.map((q) => q.text.toLowerCase()));
    assert.equal(seen.size, analysis.questions.length, "duplicate question text");
  }
});

test("the checklist carries one TBC row per open decision", async () => {
  const analysis = await analyzeRequest(SAMPLE_REQUESTS[0].text);
  const rows = deriveChecklist(analysis.requirements);
  const tbc = rows.filter((r) => r.status === "tbc").length;
  const openish =
    analysis.requirements.filter((r) => r.status === "missing").length +
    analysis.requirements.filter((r) => r.status === "unclear" && (r.type === "deliverable" || r.type === "feature")).length;
  assert.equal(tbc, openish);
});

test("the maximum allowed request length is accepted and analysed", async () => {
  const text = "We need a website with a booking form and a contact page. ".repeat(120).slice(0, MAX_REQUEST_CHARS);
  assert.equal(validateRequestText(text), null);
  const analysis = await analyzeRequest(text);
  assert.ok(analysis.requirements.length > 0);
  assert.ok(analysis.source.chars <= MAX_REQUEST_CHARS);
});

test("an empty extraction reports a warning rather than an empty brief", async () => {
  const analysis = await analyzeRequest("qwertyuiop asdfghjkl zxcvbnm qwerty asdfg zxcvb");
  assert.ok(analysis.meta.warnings.some((w) => /no requirement could be read/i.test(w)));
  assert.ok(analysis.requirements.length > 0, "open decisions should still be reported");
});
