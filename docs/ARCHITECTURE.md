# BriefReady — architecture and technical decisions

## 1. Shape of the system

```
┌──────────────────────────── Browser ────────────────────────────┐
│  Workspace.js (client component, single source of truth)        │
│    ├─ request textarea                                          │
│    ├─ SourcePane      ← source text + evidence ranges           │
│    ├─ RequirementList ← labels, editing, verification badges    │
│    ├─ QuestionsPanel  ← prioritised, copyable questions         │
│    ├─ ChecklistPanel  ← deliverables, TBC rows                  │
│    ├─ BriefDocument   ← printable brief (also rendered hidden)  │
│    └─ localStorage    ← draft survives a refresh                │
└───────────────────────────────┬─────────────────────────────────┘
                                │ POST /api/analyze {text}
┌───────────────────────────────▼─────────────────────────────────┐
│  Next.js Route Handler (nodejs runtime)                          │
│    handleAnalyze()  → validate → rate limit → analyzeRequest()   │
│                                                                  │
│    analyzeRequest()                                              │
│      if OPENROUTER_API_KEY → openrouter.analyzeWithModel()       │
│           ├─ fetch + 25s abort                                   │
│           ├─ extractJson() (tolerates fences/prose)              │
│           └─ RawAnalysis.safeParse()  ──fail──► warning          │
│      always falls back to → fallback.deterministicAnalyze()      │
│                                                                  │
│    finalizeAnalysis()                                            │
│      ├─ locateEvidence() per point → {start, end, verified}      │
│      ├─ downgrade confirmed points with no verified quote        │
│      ├─ derive checklist, stats                                  │
│      └─ Analysis (Zod-defined response shape)                    │
└───────────────────────────────┬─────────────────────────────────┘
                                │ JSON
                          client state → UI
```

## 2. Why two engines

A judge opens the deployed link. If the only path to a working demo is a paid API key that may be unset, expired
or rate-limited, the demo fails for reasons that have nothing to do with the product.

So the deterministic engine is the default, and the model is an upgrade:

- **Deterministic engine** — pure functions over the request text. It is fast (tens of milliseconds), free,
  offline, repeatable, and testable. It is also the reference implementation of the product rules: nothing is
  invented, everything is quoted.
- **OpenRouter engine** — better phrasing and coverage of vocabulary the lexicon lacks, but non-deterministic and
  capable of inventing scope. That is exactly why its output is not trusted: it goes through the same evidence
  verification as the rule engine, and any confirmed point whose quote cannot be located is downgraded.

Both produce the same `raw` object:

```js
{ projectTitle, summary, requirements: [{ type, text, status, evidence, note, vagueTerms }], questions: [{ text, priority, reason }] }
```

## 3. Evidence handling

`locateEvidence(source, quote)`:

1. Normalise both sides: lower-case, fold smart quotes and dashes, collapse whitespace, keeping a
   `normalized index → original index` map.
2. Exact substring search in the normalised text. Hit → `{start, end, verified: true}` in original offsets.
3. Miss → score every sentence by the share of the quote's words it contains; accept the best at ≥ 0.6 as
   `verified: false` (shown as "approximate match"). Below that, no evidence.

Ranges are non-overlapping when rendered: the source pane sorts them and drops any range that starts inside the
previous one, so the highlight layer stays readable.

The UI renders the source once, as a list of text nodes and `<mark>` elements built from those ranges. Clicking a
mark selects the point; "show in request" scrolls the mark into view. No second copy of the text is created, so
the quote and the source can never drift apart.

## 4. The downgrade rule

In `finalizeAnalysis()`:

```js
if (status === "confirmed" && !range) → status = "unclear", note += "The supporting phrase could not be found…"
if (status !== "missing" && !evidence) → status = "unclear", note += "No supporting phrase was supplied…"
```

This is the product's core claim expressed as code: **the tool will not show you a confirmed requirement it cannot
prove from the client's own words.** Tested in `tests/analyzer.test.js` and `tests/llm.test.js`.

## 5. Deterministic engine, step by step

1. `splitSegments()` — split on lines and sentence boundaries, keeping original offsets. Abbreviations
   (`Rs.`, `e.g.`, `approx.`) do not end a sentence, so `Rs. 60,000` stays in one piece.
2. Per segment, score six types from lexicons: date patterns, money/constraint words, deliverable nouns, feature
   verbs, dependency and responsibility patterns. The highest score wins, with a fixed tie-break order
   (dependency → responsibility → date → constraint → feature → deliverable).
3. `findVagueTerms()` — 74 curated vague terms with word-boundary matching, plus long-phrase shadowing so
   "high quality" does not also report "quality".
4. Status: `unclear` if a vague term, a question mark, or open-ended wording ("later", "not sure", "if possible")
   is present; otherwise `confirmed`.
5. `DECISION_CATALOGUE` — 13 decisions a project request must settle. Each has a `detect()` over the whole text.
   Only the ones the request does not address are reported, capped at 6, priority-ordered.
6. Questions — one per vague-wording *group* (so five design adjectives become one question that names all five),
   one per open-ended point, one per missing decision; deduplicated, priority-sorted, capped at 10.
7. `extractTitle()` — a noun ("website", "dashboard", …) plus an owner phrase ("for our bakery"), otherwise the
   first sentence, otherwise `null` and the UI shows "to be confirmed".

## 6. Prompt design (model engine)

The system prompt encodes the same rules as the engine, in the imperative:

- quote character-for-character, never paraphrase the evidence;
- never invent scope — report absent decisions as `missing` with `evidence: null`;
- `confirmed` means buildable wording, `unclear` means the wording is vague, `missing` means the decision is absent;
- max 10 questions, priority 1–3, no duplicates, plain English.

`temperature: 0.1`, `response_format: json_object`, `max_tokens: 2200`, 25 s abort. The reply is extracted from
prose/fences, then validated by `RawAnalysis`. Failure at any step → deterministic fallback + visible warning.

## 7. Front-end decisions

- **One client component owns the analysis.** Everything else is presentational, so edits (text, label, add,
  delete) are simple immutable updates on one object and the checklist, stats and brief stay in sync.
- **Checklist is derived, not stored.** `deriveChecklist(requirements)` runs on every render, so editing a
  deliverable updates the checklist immediately. Only the tick state is stored, keyed by requirement id.
- **Editable everything.** Requirement text is an auto-growing textarea, the label is a `<select>`, the title is an
  input, questions are textareas. A judge can change the tool's mind, which is the point of "user correction
  controls".
- **Print over PDF generation.** `BriefDocument` is real DOM with a print stylesheet (`@page A4`, `14mm` margins,
  `.screen-only` hidden, break-inside avoided on list items). The user gets selectable text and a small bundle.
- **Accessibility:** semantic landmarks, labelled controls, `role="tablist"` with `aria-selected`, marks are
  focusable with Enter/Space, `aria-live="polite"` around results, visible focus rings, colour never the only
  signal (label text accompanies every badge).

## 8. Deployment

```bash
npm run build
npm start                     # any Node host
```

Vercel: import the repository, framework preset Next.js, add `OPENROUTER_API_KEY` (and optionally
`OPENROUTER_MODEL`) as an environment variable, deploy. No database, no other services.

Note: the in-memory rate limiter is per instance. On serverless hosting, use the platform's rate limiting or a
shared store if the endpoint is public.

## 9. Extension points

| Want to change | Edit |
|---|---|
| Vague terms and their questions | `lib/analyzer/lexicon.js` → `VAGUE_TERMS`, `VAGUE_GROUP_QUESTION` |
| Decisions a request must settle | `lib/analyzer/lexicon.js` → `DECISION_CATALOGUE` |
| Vocabulary for deliverables/constraints | `lib/analyzer/lexicon.js` → `DELIVERABLE_TERMS`, `CONSTRAINT_TERMS` |
| Model or sampling | `OPENROUTER_MODEL`, `lib/analyzer/openrouter.js` |
| Prompt rules | `lib/analyzer/prompt.js` |
| Response contract | `lib/analyzer/schema.js` |
| Export format | `lib/brief.js` (`buildBriefMarkdown`) |
