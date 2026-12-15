import assert from "node:assert/strict";
import test from "node:test";

import { analyzeRequest } from "../lib/analyzer/index.js";
import { mergeRaw } from "../lib/analyzer/merge.js";
import { splitRequirement, revertChange, canSplit } from "../lib/edits.js";
import { buildBriefMarkdown, buildClientBriefMarkdown } from "../lib/brief.js";

test("a sentence that produces no point is reported as unread", async () => {
  const analysis = await analyzeRequest(
    "We need a booking form and payments sorted before Diwali. The office is on the second floor."
  );
  assert.ok(analysis.coverage);
  assert.ok(analysis.coverage.total >= 2);
  assert.ok(
    analysis.coverage.unread.some((clause) => /second floor/i.test(clause.text)),
    "the inert sentence should appear in coverage.unread"
  );
});

test("the model and the engine merge instead of duplicating", () => {
  const source = "We need a bakery website with a menu page.";
  const base = {
    projectTitle: "Bakery",
    summary: "",
    requirements: [
      { type: "deliverable", text: "Bakery website", status: "confirmed", evidence: "bakery website", vagueTerms: [], note: null },
    ],
    questions: [{ text: "How many pages?", priority: 1 }],
  };
  const extra = {
    projectTitle: "Bakery site",
    requirements: [
      { type: "deliverable", text: "Bakery website with a menu", status: "unclear", evidence: "bakery website", vagueTerms: ["menu"], note: null },
    ],
    questions: [{ text: "How many pages?", priority: 2 }, { text: "Who writes the menu?", priority: 1 }],
  };

  const merged = mergeRaw(base, extra, source);
  assert.equal(merged.requirements.length, 1, "overlapping evidence must collapse to one point");
  assert.equal(merged.requirements[0].status, "unclear", "the stricter label wins");
  assert.equal(merged.questions.length, 2, "duplicate questions are dropped, new ones kept");
});

test("severity follows the vague group and cosmetic decisions ask nothing", async () => {
  const analysis = await analyzeRequest("Please make it SEO friendly and fast on mobile. We need a website for our bakery.");
  const point = analysis.requirements.find((r) => /seo/i.test(r.text));
  assert.equal(point.severity, "acceptance");

  assert.equal(
    analysis.questions.some((q) => /support after launch/i.test(q.text)),
    false,
    "a cosmetic decision must not generate a question"
  );
});

test("splitting a point yields two verified halves and reverts cleanly", async () => {
  const analysis = await analyzeRequest("We need a booking form and payments sorted before Diwali.");
  const point = analysis.requirements.find((r) => /booking form/i.test(r.text));
  assert.ok(point && canSplit(point), "expected a splittable point");

  const split = splitRequirement(analysis, point.id);
  const children = split.requirements.filter((r) => r.id.startsWith(point.id));
  assert.equal(children.length, 2);
  assert.ok(children.every((child) => child.evidenceVerified));
  assert.ok(children[0].evidenceRange.end <= children[1].evidenceRange.start);

  const entry = split.log[split.log.length - 1];
  assert.equal(entry.type, "split");

  const reverted = revertChange(split, entry.id);
  assert.ok(reverted.requirements.some((r) => r.id === point.id), "the original point is restored");
  assert.equal(reverted.requirements.filter((r) => r.id.startsWith(point.id)).length, 1);
});

test("the client brief carries no evidence, reasoning or corrections", async () => {
  const analysis = await analyzeRequest("We need a modern website for our bakery, quickly. Budget is around 15k.");

  const client = buildClientBriefMarkdown(analysis);
  assert.match(client, /TBC/);
  assert.match(client, /## Questions/);
  assert.doesNotMatch(client, /Client wording/);
  assert.doesNotMatch(client, /could not be found/);
  assert.doesNotMatch(client, /rule engine|OpenRouter/);

  const internal = buildBriefMarkdown(analysis);
  assert.match(internal, /Client wording/);
});

test("the rule engine still contributes when the model succeeds", async () => {
  process.env.OPENROUTER_API_KEY = "test-key";
  const original = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => ({
      choices: [
        {
          message: {
            content: JSON.stringify({
              title: "Booking site",
              requirements: [{ type: "deliverable", text: "Booking form", status: "confirmed", evidence: "booking form" }],
              questions: [],
            }),
          },
        },
      ],
    }),
  });

  try {
    const analysis = await analyzeRequest("We need a booking form. Budget is Rs 40,000.");
    assert.equal(analysis.meta.engine, "openrouter");
    assert.ok(
      analysis.requirements.some((r) => /budget/i.test(r.text)),
      "the engine's budget point must survive the merge"
    );
  } finally {
    globalThis.fetch = original;
    delete process.env.OPENROUTER_API_KEY;
  }
});
