# BriefReady

**Turn a vague client message into a brief you can defend.**

BriefReady takes one pasted client request and returns a draft project brief that separates what the client
actually said from what is vague or missing. Every extracted point keeps the client's own phrase as evidence,
and anything the request does not settle stays marked **TBC** instead of being guessed.

Built for **CodeElitePune 2026 — Round 2 (The Build)** by **Stoic Maniacs** (Siddheshwar Salunke, solo).

![BriefReady reviewing a client request](docs/screenshot.png)

---

## The problem this addresses

> "Build a modern website quickly" does not say how many pages are needed, what the site must do, who will
> provide the content, or what "quickly" means.

A freelancer reading that message has to guess. The guess becomes an estimate, the estimate becomes a
commitment, and the gap only shows up as rework. BriefReady exists to make that gap visible *before* the
estimate: it quotes the request, labels each point, and lists the questions that would close the gap.

## What it does

1. **Paste one request** — the text stays exactly as the client sent it.
2. **Points are extracted** — deliverables, features, constraints, dates, dependencies, responsibilities.
3. **Each point keeps its evidence** — the supporting phrase is highlighted in the original message, and
   clicking a highlight jumps to the point (and back).
4. **Each point is labelled** — `Confirmed`, `Unclear` (with the vague words named) or `Missing` (a decision the
   request never settles).
5. **Quotes are verified against the text** — a point cannot stay `Confirmed` unless its phrase appears word for
   word in the request. If it cannot be found, the point is downgraded automatically and the reason is shown.
6. **Questions are generated** — short, prioritised, copyable, one per unresolved decision.
7. **You edit and export** — every field is editable, labels can be corrected, points and questions can be added
   or removed, then copy the brief as Markdown, download `.md`, or print to PDF.

## Quick start

```bash
npm install
npm run dev          # http://localhost:3000
```

That is enough — **no API key is required**. Without a key the app runs on the built-in deterministic engine.

To use a language model instead:

```bash
cp .env.example .env.local
# add OPENROUTER_API_KEY=sk-or-...
# optionally OPENROUTER_MODEL=openai/gpt-4o-mini
npm run dev
```

```bash
npm test             # 32 tests, no network needed
npm run build && npm start
```

Demo links: `/?demo=bakery`, `/?demo=dashboard`, `/?demo=ecommerce` load a sample request and analyse it
immediately.

## Two engines, one contract

| | Deterministic engine (default) | OpenRouter engine |
|---|---|---|
| Needs a key | No | Yes |
| What it is | A rule engine over a curated vocabulary of vague terms, deliverable nouns, constraint words, date patterns and a catalogue of decisions a request must settle | A language model asked for strict JSON, validated with Zod |
| Why it exists | Guarantees the product works in front of a judge, offline, with zero cost, and gives a repeatable baseline to test the model against | Produces better phrasing and catches requirements the vocabulary does not cover |

Both engines return the same raw shape and pass through the **same** `finalizeAnalysis()` step, so the evidence
checks, downgrade rules and TBC handling are identical no matter which one produced the draft.

If the model call fails, times out (25 s), returns prose instead of JSON, or returns JSON that fails the Zod
schema, the request is served by the deterministic engine and the UI shows a plain-language warning saying so.
A malformed model reply can never reach the screen.

**Model disclosure:** the model is set by `OPENROUTER_MODEL` (default `openai/gpt-4o-mini`) and the model id is
printed on every brief and in the header pill, so a reviewer always knows which engine produced what.
`GET /api/health` reports the active engine and model.

## Architecture

```
app/
  page.js                    Server component shell
  layout.js                  Metadata, fonts, global styles
  globals.css                Tailwind layers + print stylesheet
  api/analyze/route.js       POST endpoint: parse body, delegate, wrap in NextResponse
  api/health/route.js        GET engine/model status
components/
  Workspace.js               Client state: request → analysis → edits → export
  SourcePane.js              The client's message with evidence highlights
  RequirementList.js         Point cards: label, evidence, vague words, editing
  QuestionsPanel.js          Prioritised questions, copy, asked-tracking
  ChecklistPanel.js          Deliverables checklist with TBC rows
  BriefDocument.js           The printable brief
  ui.js                      Small design-system primitives (button, badge, tabs)
lib/
  analyzer/
    index.js                 analyzeRequest(): engine choice, validation, orchestration
    openrouter.js            Fetch, timeout, JSON extraction, schema validation
    prompt.js                System + user prompt
    schema.js                Zod contracts for the model reply and the API response
    fallback.js              Deterministic engine
    lexicon.js               Vague terms, vocabularies, decision catalogue
    text.js                  Normalisation, segmentation, evidence location
    finalize.js              Evidence verification, downgrade rules, checklist, stats
    handler.js               Framework-free request handling (validation, rate limit)
  brief.js                   Checklist derivation, stats, Markdown export
  samples.js                 Demo requests
tests/                       32 tests: analyzer, API handler, LLM path, reliability
```

Request flow:

```
browser → POST /api/analyze → handleAnalyze (validate, rate limit)
        → analyzeRequest → OpenRouter?  ── ok ──┐
                        └── fallback ─────────┤
                                              ↓
                                   finalizeAnalysis (verify quotes,
                                   downgrade, checklist, stats)
                                              ↓
                                     JSON → client state → UI
```

More detail in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## API

`POST /api/analyze`

```json
{ "text": "Hi, we need a modern website for our bakery, quickly." }
```

Returns `{ ok: true, analysis: {...} }` with `meta` (engine, model, duration, warnings), `source`, `project`,
`requirements[]`, `questions[]`, `checklist[]` and `stats`. Errors return `{ ok: false, error }` with 400
(invalid input), 429 (rate limited) or 500.

Limits: 20–8,000 characters per request, 12 requests per minute per IP. The request text is not logged or
stored server-side.

## Testing

```bash
npm test
```

32 tests, all offline. They cover the claims the product makes:

- evidence lookup finds exact phrases, tolerates smart quotes and whitespace, and reports a miss rather than
  inventing a match;
- a `Confirmed` point whose quote is not in the request is downgraded, with the reason recorded;
- vague wording is labelled and the term is captured; a missing deadline is reported, a stated one is not;
- every `Confirmed`/`Unclear` point in all three samples carries a verbatim quote that exists in the source;
- the deterministic engine produces identical output on repeat runs;
- the Markdown brief contains TBC markers, evidence quotes and the question list;
- the API handler returns 200/400/429 correctly and enforces the burst limit;
- the model path: fenced JSON is parsed, a valid reply is used, an invented quote inside a valid reply is still
  downgraded, and a malformed reply / HTTP error / schema violation falls back with a warning;
- reliability: markup in a request is returned as text and never rendered as HTML, Devanagari/emoji input works,
  CRLF offsets stay aligned, evidence ranges never overlap or run past the end, duplicate sentences are not
  duplicated as points, questions stay unique and capped, and the maximum allowed input is accepted.

## Design decisions

- **Evidence as offsets, not strings.** Quotes are located in the original text and stored as `{start, end}`, so
  the source pane can highlight them and the brief can show them without re-searching. Exact matches are
  `verified`; a sentence-level fuzzy match is allowed but flagged as `approximate`.
- **Downgrade over delete.** A hallucinated quote is not silently dropped; the point stays, labelled `Unclear`,
  with the reason visible. The user sees the failure instead of losing information.
- **Missing decisions come from a catalogue, not from the model's imagination.** Each entry says what a project
  request must settle (deadline, page count, content ownership, definition of done, budget, revisions, devices,
  hosting, integrations, support, brand assets, success measure, language) and is only reported when the request
  does not already address it.
- **No database, no accounts.** Client-side state plus `localStorage`, as planned in Round 1. This keeps the
  privacy story simple: there is nothing to retain.
- **Framework-free handler.** `handleAnalyze()` is plain JavaScript so the whole HTTP contract is unit tested
  without booting Next.js.
- **Print, not a PDF library.** The brief is a print stylesheet on a real DOM document, which keeps the bundle
  small, keeps the text selectable, and lets the user choose "Save as PDF" in any browser.

## Responsible design

- **Privacy:** the request text is used for one analysis call and is not logged or persisted server-side. Drafts
  live in the browser's `localStorage` and can be cleared with "New request". The landing page warns users not to
  paste information they are not authorised to share.
- **Security:** the OpenRouter key is read from the server environment only and never reaches the client. Input is
  length-limited and type-checked, the model reply is schema-validated, and the endpoint is rate limited.
- **Transparency:** every point shows its source phrase and whether the quote was verified. The engine and model
  are shown on every brief.
- **Human oversight:** nothing is exported without the user's action, every field is editable, and the brief
  carries a footer stating it is a scoping aid, not a contract.
- **AI limits, stated in the product:** the "How it works" dialog says plainly what the tool will not do.

## Progress against the Round 1 plan

Every capability the plan promised is in this build. The detailed mapping, the criterion-by-criterion evidence and
a three-minute judge walkthrough are in [`docs/ROUND2_EVIDENCE.md`](docs/ROUND2_EVIDENCE.md).

| Planned | Built | Where |
|---|---|---|
| Next.js / React / JavaScript, App Router | Yes | `app/` |
| Tailwind + shadcn/ui-style components | Yes, primitives authored locally (no Radix) | `components/ui.js` |
| Route Handlers for the API | Yes | `app/api/analyze/route.js` |
| OpenRouter gateway, model configurable | Yes | `lib/analyzer/openrouter.js` |
| Zod validation of model responses | Yes | `lib/analyzer/schema.js` |
| PDF export | Yes, via print-to-PDF (allowed by the plan) | `globals.css`, `BriefDocument.js` |
| Client-side state, no accounts | Yes | `Workspace.js` + `localStorage` |
| Seven-step workflow | Yes | the four tabs |
| Deployed link | **Not yet** — needs the Vercel account | `docs/ARCHITECTURE.md` |

## Round 2 submission checklist

| Requirement | Where it is |
|---|---|
| Functional product / demonstrable MVP | This repo — `npm run dev`, no key needed |
| Public source repository | This repository |
| Deployed link or clear demonstration | `npm run build && npm start`, plus `/?demo=bakery`; deployment steps in `docs/ARCHITECTURE.md` |
| Product architecture and technical decisions | `README.md` (above) and `docs/ARCHITECTURE.md` |
| APIs, models, libraries, services used | Below, and `docs/ARCHITECTURE.md` |
| Evidence of user testing | `docs/USER_TESTING.md` (script, record sheet and how to report results) |
| Contribution statement | Below |

## The three improvements named in the Round 1 plan

The plan promised three things for the final round. Each one is already started in this build, so Round 3
extends working code rather than starting over:

1. **Stronger evidence alignment and user correction controls** — quotes are stored as source offsets and
   highlighted in place; each quote is marked verified or approximate; confirmed points are downgraded when the
   quote cannot be found; every point's label, wording and existence is editable, and points can be added by hand.
2. **More reliable ambiguity and missing-information analysis** — a curated vague-term lexicon with grouped,
   answerable question templates; a catalogue of 13 decisions a request must settle, each only reported when the
   request does not address it; the same checks run over the model's output.
3. **Improved PDF brief quality and usability** — a dedicated print stylesheet and a document-shaped brief
   (letterhead, sections, checkboxes, footer disclaimer), copy/download as Markdown, and a layout built for a
   single screen: source on the left, review on the right.

## Known limitations

- The deterministic engine is vocabulary-driven: wording outside its lexicon (unusual trade terms, non-English
  requests, heavy Hinglish) will be under-extracted. The model engine handles those better.
- Evidence matching is normalised string matching, not semantic matching. A paraphrase that shares no words with
  the source will be reported as unverified.
- The "missing decisions" catalogue is opinionated about what a web project should settle. It can be extended in
  `lib/analyzer/lexicon.js` without touching the UI.
- Ambiguity detection flags some useful words as vague (for example "responsive"). That is deliberate — the
  question then asks which devices — but it can feel noisy on a well-written request.
- No persistence, no accounts, no multi-request projects, no team collaboration, as scoped in Round 1.
- Rate limiting is per-instance and in-memory; on a serverless host each instance counts separately.

## Dependencies and disclosure

Runtime: `next`, `react`, `react-dom`, `zod`, `clsx`, `tailwind-merge`.
Build: `tailwindcss`, `postcss`, `autoprefixer`.
External services: OpenRouter (optional, model configurable). No analytics, no fonts CDN, no tracking.

- No template, starter kit or boilerplate was used. The project was scaffolded by hand in this repository.
- The UI primitives are written in the shadcn/ui style (Tailwind + a `cn()` helper) rather than generated with the
  shadcn CLI, so there is no Radix dependency and no unused component code.
- AI-assisted development is disclosed: an AI coding assistant was used during the build for scaffolding, test
  writing and review. All product decisions, vocabulary, prompt rules and checks were specified for this project,
  and every claim in this README is backed by a test in `tests/`.

## Contribution statement

**Siddheshwar Salunke** (Stoic Maniacs, solo team) — product design, requirements analysis, frontend, backend,
OpenRouter integration, deterministic engine, tests, documentation and deployment.
