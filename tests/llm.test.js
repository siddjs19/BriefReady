import assert from "node:assert/strict";
import test from "node:test";

import { extractJson, DEFAULT_MODEL } from "../lib/analyzer/openrouter.js";
import { analyzeRequest } from "../lib/analyzer/index.js";

const SOURCE = "We need a bakery website with a menu page and a contact form. Budget is Rs 40,000. Launch by 20 March.";

const GOOD_REPLY = {
  projectTitle: "Bakery website",
  summary: "A small bakery site with two pages.",
  requirements: [
    { type: "deliverable", text: "Bakery website", status: "confirmed", evidence: "bakery website", note: null, vagueTerms: [] },
    { type: "feature", text: "Menu page", status: "confirmed", evidence: "a menu page", note: null, vagueTerms: [] },
    {
      type: "feature",
      text: "Online payments",
      status: "confirmed",
      evidence: "accept credit cards online",
      note: null,
      vagueTerms: [],
    },
  ],
  questions: [{ text: "Who supplies the menu text?", priority: 1, reason: "Not stated." }],
};

function mockFetch(handler) {
  const original = globalThis.fetch;
  globalThis.fetch = handler;
  return () => {
    globalThis.fetch = original;
  };
}

test("extractJson reads JSON out of a fenced reply", () => {
  const parsed = extractJson('Here you go:\n```json\n{"a":1}\n```\nThanks');
  assert.deepEqual(parsed, { a: 1 });
});

test("a valid model reply is used and its invented quote is downgraded", async () => {
  process.env.OPENROUTER_API_KEY = "test-key";
  process.env.BRIEFREADY_FORCE_DETERMINISTIC = "false";
  const restore = mockFetch(async () => ({
    ok: true,
    json: async () => ({ choices: [{ message: { content: JSON.stringify(GOOD_REPLY) } }] }),
  }));
  try {
    const analysis = await analyzeRequest(SOURCE);
    assert.equal(analysis.meta.engine, "openrouter");
    assert.equal(analysis.meta.model, DEFAULT_MODEL);

    const invented = analysis.requirements.find((r) => /payments/i.test(r.text));
    assert.equal(invented.status, "unclear", "a quote not present in the request must not stay confirmed");
    assert.equal(invented.evidenceVerified, false);

    const real = analysis.requirements.find((r) => /menu page/i.test(r.evidence || ""));
    assert.equal(real.status, "confirmed");
    assert.equal(real.evidenceVerified, true);
  } finally {
    restore();
    delete process.env.OPENROUTER_API_KEY;
  }
});

test("a malformed model reply falls back to the rule engine with a warning", async () => {
  process.env.OPENROUTER_API_KEY = "test-key";
  const restore = mockFetch(async () => ({
    ok: true,
    json: async () => ({ choices: [{ message: { content: "I cannot do that." } }] }),
  }));
  try {
    const analysis = await analyzeRequest(SOURCE);
    assert.equal(analysis.meta.engine, "deterministic");
    assert.ok(analysis.meta.warnings.length > 0);
    assert.ok(analysis.requirements.length > 0);
  } finally {
    restore();
    delete process.env.OPENROUTER_API_KEY;
  }
});

test("an API error falls back to the rule engine with a warning", async () => {
  process.env.OPENROUTER_API_KEY = "test-key";
  const restore = mockFetch(async () => ({ ok: false, status: 502, text: async () => "upstream error" }));
  try {
    const analysis = await analyzeRequest(SOURCE);
    assert.equal(analysis.meta.engine, "deterministic");
    assert.match(analysis.meta.warnings[0], /502/);
  } finally {
    restore();
    delete process.env.OPENROUTER_API_KEY;
  }
});

test("a reply that breaks the schema is rejected, not patched", async () => {
  process.env.OPENROUTER_API_KEY = "test-key";
  const bad = { requirements: [{ type: "not-a-type", text: "x", status: "confirmed" }] };
  const restore = mockFetch(async () => ({
    ok: true,
    json: async () => ({ choices: [{ message: { content: JSON.stringify(bad) } }] }),
  }));
  try {
    const analysis = await analyzeRequest(SOURCE);
    assert.equal(analysis.meta.engine, "deterministic");
    assert.match(analysis.meta.warnings[0], /schema/i);
  } finally {
    restore();
    delete process.env.OPENROUTER_API_KEY;
  }
});
