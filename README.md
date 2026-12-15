# BriefReady

**Turn a vague client message into a brief you can defend.**

BriefReady takes one pasted client request and returns a draft project brief that separates what the client
actually said from what is vague or missing. Every extracted point keeps the client's own phrase as evidence,
anything the request does not settle stays marked **TBC** instead of being guessed, and the result prints as two
documents: an internal brief with its evidence, and a client-safe scope you can send.

![BriefReady reviewing a client request](docs/screenshot.png)

---

## Contents

- [BriefReady](#briefready)
  - [Contents](#contents)
  - [The problem](#the-problem)
  - [What it does](#what-it-does)
  - [Feature reference](#feature-reference)
  - [Quick start](#quick-start)
  - [Configuration](#configuration)
  - [How the analysis works](#how-the-analysis-works)
  - [The two engines](#the-two-engines)
  - [Architecture](#architecture)
  - [The analysis object](#the-analysis-object)
  - [API reference](#api-reference)
    - [`POST /api/analyze`](#post-apianalyze)
    - [`GET /api/health`](#get-apihealth)
    - [`GET /api/analyze`](#get-apianalyze)
  - [Editing, corrections and history](#editing-corrections-and-history)
  - [Export](#export)
  - [Testing](#testing)
  - [Design decisions](#design-decisions)
  - [Responsible design](#responsible-design)
  - [Accessibility](#accessibility)
  - [Known limitations](#known-limitations)
  - [Roadmap](#roadmap)
  - [Dependencies and disclosure](#dependencies-and-disclosure)

---

## The problem

> "Build a modern website quickly" does not say how many pages are needed, what the site must do, who will
> provide the content, or what "quickly" means.

A freelancer reading that message has to guess. The guess becomes an estimate, the estimate becomes a
commitment, and the gap only shows up as rework, usually at handover.

The failure is not that the request is short. It is that the request mixes three different kinds of statement
without marking which is which:

- things the client actually decided (**"a page for our cakes"**);
- things the client described with a word that has no shared meaning (**"modern", "clean", "quickly"**);
- things nobody has decided yet, and that nobody noticed were missing (**deadline, budget, who writes the copy**).

BriefReady's job is to separate those three before the estimate is written, and to keep the client's own wording
attached to each so the separation can be checked.

## What it does

1. **Paste one request.** The text is treated as evidence, not as input to be rewritten. It is never altered,
   summarised or paraphrased.
2. **Points are extracted.** Deliverables, features, constraints, dates, dependencies and responsibilities are
   identified separately, up to 40 points per request.
3. **Each point keeps its evidence.** The supporting phrase is located in the original text as a character range,
   so it can be highlighted in place and reopened from the brief at any time.
4. **Each point is labelled.** `Confirmed` means the wording is buildable. `Unclear` means the wording exists but
   is vague, and the vague words are named. `Missing` means the request never settles the decision at all.
5. **Quotes are verified.** A point cannot remain `Confirmed` unless its phrase appears word for word in the
   request. If it cannot be found, the point is downgraded automatically and the reason is recorded.
6. **Gaps are ranked by what they block.** Estimating, starting, or accepting the work. The question list is the
   few decisions that stop the job, not a flat checklist of everything.
7. **Ignored sentences are reported.** Any sentence in the request that produced no point is listed with its
   wording, and can be adopted as a point in one click.
8. **You edit, then export.** Split or merge points, correct labels, revert any change, keep every version in a
   local history, then copy as Markdown or print the internal brief or the client-safe one.

## Feature reference

| Capability | Where | Notes |
|---|---|---|
| Paste a request | Landing screen | 20–8,000 characters, validated server-side |
| Sample requests | Landing screen | Three samples, plus deep links `?demo=` |
| Deep links to a panel | URL | `?demo=bakery&tab=questions` |
| Extract six requirement types | Requirements tab | deliverable, feature, constraint, date, dependency, responsibility |
| Evidence highlighting | Left pane | Each point's phrase marked in the original text |
| Jump between point and source | Both directions | Click a highlight, or "show in request" |
| Verified vs approximate match | Point card | Green tick or amber warning per quote |
| Automatic downgrade | Server | Confirmed → Unclear when the quote is absent |
| Vague-word flagging | Point card | 74 terms, shown as chips |
| Severity per gap | Point card, brief | Blocks estimating / starting / acceptance |
| Missing-decision catalogue | Questions, checklist | 13 decisions, filtered by project category |
| Prioritised questions | Questions tab | Grouped by severity, capped at ten, deduplicated |
| Copy questions | Questions tab | Clipboard, plain text |
| Deliverables checklist | Checklist tab | Confirmed rows plus TBC rows |
| Coverage report | Above the grid | Sentences that produced no point, with "+ add as point" |
| Inline editing | Point card | Auto-growing textarea |
| Label correction | Point card | Select: Confirmed / Unclear / Missing |
| Add or delete a point | Requirements tab | Manual points are marked "added by you" |
| Split a point | Point card | Only when the quote has two clauses |
| Merge with next | Point card | Only for adjacent points of the same type |
| Correction log | Header chip | Every edit, with revert |
| Two documents | Brief tab | Internal and client-safe, switchable |
| Markdown export | Header, Brief tab | Follows the selected variant |
| `.md` download | Header | Named after the project and variant |
| Print / save as PDF | Header, Brief tab | A4 stylesheet, no PDF library |
| Brief history | Header chip | Local, last 20 briefs |
| Versions per brief | History drawer | Last 5 states, switchable |
| Draft persistence | Automatic | Survives a refresh in the same browser |
| Engine indicator | Header | Rule engine or model, with the model id |
| Warnings | Below the header | Plain-language reason when the model path failed |
| Health endpoint | `/api/health` | Provider, model, engine |
| Rate limiting | Server | 12 requests per minute per IP |
| Error recovery | React boundary, route error page | A fault does not blank the page |

## Quick start

```bash
npm install
npm run dev          # http://localhost:3000
```

That is enough. **No API key is required** — the built-in rule engine answers every request, in tens of
milliseconds, with no network call.

To add a language model on top of it:

```bash
cp .env.example .env.local
```

```bash
LLM_BASE_URL=https://openrouter.ai/api/v1      # or https://api.groq.com/openai/v1
LLM_API_KEY=sk-or-...
LLM_MODELS=google/gemma-4-31b-it:free,meta/muse-ember-1.1:free
LLM_REASONING_EFFORT=low                        # optional, for reasoning-capable models
```

Any OpenAI-compatible chat completions endpoint works. OpenRouter and Groq are the two tested; `OPENROUTER_*`
variables are still read as a fallback, so switching provider is an environment change, not a code change.

```bash
npm test             # 38 tests, no network needed
npm run build && npm start
```

Demo links:

```
/?demo=bakery
/?demo=dashboard
/?demo=ecommerce
/?demo=bakery&tab=questions
/?demo=dashboard&tab=brief
```

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `LLM_BASE_URL` | `https://openrouter.ai/api/v1` | Any OpenAI-compatible endpoint |
| `LLM_API_KEY` | — | Provider key. Without it the engine answers alone |
| `LLM_MODELS` | `openai/gpt-oss-120b` | Comma-separated fallback chain, tried in order |
| `LLM_REASONING_EFFORT` | unset | `low`, `medium` or `high`; lowers token spend on reasoning models |
| `LLM_TIMEOUT_MS` | `60000` | Per-call budget before the chain moves on |
| `BRIEFREADY_FORCE_DETERMINISTIC` | `false` | `true` disables the model call entirely |
| `OPENROUTER_API_KEY` | — | Fallback for `LLM_API_KEY` |
| `OPENROUTER_MODEL` / `OPENROUTER_MODELS` | — | Fallback for `LLM_MODELS` |

Server limits: 20–8,000 characters per request, 12 requests per minute per IP, model call 60 s, browser request
90 s, platform function limit 90 s.

## How the analysis works

```
request text
   │
   ├─ rule engine ──────────────► points, questions, missing decisions, category
   │                                  │
   ├─ language model (optional) ──────┤
   │                                  ▼
   │                            merge (dedupe by evidence overlap,
   │                            stricter label wins, questions unioned)
   │                                  │
   └──────────────────────────────────▼
                              finalizeAnalysis
                                ├─ locate every quote in the source
                                ├─ downgrade anything unverifiable
                                ├─ derive vague terms, severity, impact
                                ├─ compute coverage of every sentence
                                ├─ build checklist, gaps, stats
                                └─ assemble the response object
```

Four rules govern the finalise step, and they are the same whichever engine produced the draft:

1. **A quote must exist.** `locateEvidence()` normalises casing, smart quotes and whitespace, then maps the match
   back to original character offsets. Exact matches count as verified; a sentence-level match at 60% word
   overlap is accepted but flagged approximate; anything else returns nothing.
2. **Unverifiable means unconfirmed.** A `Confirmed` point with no locatable quote is downgraded to `Unclear` and
   the reason is appended to its note.
3. **Silence is reported.** Every sentence in the request is checked against the evidence ranges. Sentences that
   no point cites are returned as `coverage.unread`, and the interface lists them.
4. **Severity comes from what the gap blocks**, not from how interesting it is: estimating, starting, acceptance,
   or cosmetic. Cosmetic gaps never generate questions.

## The two engines

| | Rule engine | Language model |
|---|---|---|
| Needs a key | No | Yes |
| Latency | Tens of milliseconds | Seconds |
| Always runs | Yes | Only when configured |
| Strength | Judgement: classification, decision catalogue, severity, question selection, evidence offsets | Reading: vocabulary the lexicon lacks, prose restated as usable requirement lines |
| Weakness | Silent omission on unfamiliar wording — now surfaced by the coverage report | Invented scope — caught by the same evidence check as the engine |
| Failure mode | Under-extraction | Hallucination, truncation, rate limits |

The engine is not a fallback; it is a co-author. It costs nothing to run, so it runs on every request and its
output is merged with the model's rather than replaced by it. Overlapping points collapse into one, the stricter
label wins, and the engine's questions are the floor the model can only add to.

If the model call fails, times out, returns prose instead of JSON, or returns JSON that fails the Zod schema, the
engine's analysis is used unchanged and the interface shows a warning naming the reason.

## Architecture

```
app/
  page.js                    Server component shell
  layout.js                  Metadata, global styles
  globals.css                Tailwind layers + print stylesheet
  error.js                   Route-level error boundary
  api/analyze/route.js       POST endpoint: parse body, delegate, wrap in NextResponse
  api/health/route.js        GET provider/model status
components/
  Workspace.js               Client state: request → analysis → edits → history → export
  SourcePane.js              The client's message with evidence highlights
  RequirementList.js         Point cards: label, severity, evidence, split/merge
  QuestionsPanel.js          Questions grouped by what each answer unblocks
  ChecklistPanel.js          Deliverables checklist with TBC rows
  BriefDocument.js           The printable brief, internal or client-safe
  ErrorBoundary.js           Keeps a rendering fault from blanking the page
  ui.js                      Small design-system primitives (button, badge, tabs)
lib/
  analyzer/
    index.js                 analyzeRequest(): engine, model, merge, orchestration
    openrouter.js            Provider-agnostic client: retry chain, timeout, JSON extraction
    prompt.js                Compact system and user prompt
    schema.js                Zod contracts for the model reply and the API response
    fallback.js              Deterministic engine
    lexicon.js               Vague terms, vocabularies, decision catalogue
    severity.js              What each gap blocks, and project categories
    text.js                  Normalisation, segmentation, evidence location
    finalize.js              Verification, downgrade, severity, coverage, gaps, checklist
    merge.js                 Union of engine and model points without duplicates
    handler.js               Framework-free request handling (validation, rate limit)
  brief.js                   Checklist derivation, stats, both Markdown exports
  edits.js                   Split, merge, correction log, revert
  history.js                 Local brief history with versions
  samples.js                 Demo requests
tests/                       38 tests across analyzer, API handler, LLM path, reliability, improvements
docs/                        Architecture, evidence map, submission notes, testing protocol
```

Module responsibilities:

| Module | Owns | Never does |
|---|---|---|
| `fallback.js` | Pattern extraction, decision detection, question generation | Invent scope, or restate a client sentence as fact |
| `openrouter.js` | HTTP, retry, timeout, JSON extraction, schema validation | Decide what is true |
| `merge.js` | Collapsing duplicates across engines | Choosing a label over the stricter one |
| `finalize.js` | Evidence verification, downgrade, severity, coverage | Trust a quote it cannot locate |
| `edits.js` | User corrections, split, merge, revert | Change evidence ranges it cannot prove |
| `history.js` | Local versions of a brief | Store anything server-side |
| `brief.js` | Checklist, stats, both Markdown exports | Leak evidence into the client document |

## The analysis object

The shape every panel renders from, and the shape `POST /api/analyze` returns:

```json
{
  "meta": {
    "engine": "openrouter | deterministic",
    "mode": "hybrid",
    "engineLabel": "Language model + rule engine",
    "model": "openai/gpt-oss-120b",
    "generatedAt": "2026-12-15T09:14:00.000Z",
    "durationMs": 4210,
    "warnings": []
  },
  "source": { "text": "...", "chars": 412, "words": 68 },
  "project": {
    "title": "Bakery – Website",
    "titleStatus": "confirmed | missing",
    "summary": "12 points were read from the request..."
  },
  "category": "site | redesign | feature-add | integration",
  "requirements": [
    {
      "id": "req-1",
      "type": "deliverable",
      "text": "Look professional and clean, with a page for our cakes",
      "status": "unclear",
      "evidence": "We want it to look professional and clean",
      "evidenceRange": { "start": 55, "end": 96 },
      "evidenceRanges": [{ "start": 55, "end": 96 }],
      "sentenceRange": { "start": 55, "end": 143 },
      "evidenceVerified": true,
      "vagueTerms": ["clean", "professional"],
      "severity": "estimate",
      "impact": "The build cannot be priced until this is answered.",
      "note": "Vague wording: \"clean\", \"professional\"...",
      "origin": "auto | user"
    }
  ],
  "questions": [
    {
      "id": "q-1",
      "text": "You used \"modern, clean and professional\" for the look and feel...",
      "priority": 1,
      "severity": "estimate",
      "reason": "The request uses \"modern\", \"clean\"..."
    }
  ],
  "checklist": [
    { "id": "c-1", "text": "...", "status": "confirmed | tbc", "requirementId": "req-1" }
  ],
  "gaps": {
    "estimate": 3, "start": 1, "acceptance": 2, "cosmetic": 2,
    "statement": "3 answers needed before this can be estimated."
  },
  "coverage": {
    "total": 9, "covered": 6,
    "unread": [{ "start": 210, "end": 262, "text": "The office is on the second floor." }]
  },
  "log": [
    { "id": "c-abc-0", "at": "2026-12-15T09:16:02.000Z", "type": "label", "requirementId": "req-1", "before": [{}], "after": ["req-1"] }
  ],
  "stats": {
    "confirmed": 4, "unclear": 6, "missing": 6,
    "evidenceVerified": 6, "evidenceChecked": 6, "questions": 10
  }
}
```

## API reference

### `POST /api/analyze`

Request:

```json
{ "text": "Hi, we need a modern website for our bakery, quickly." }
```

Response: `{ "ok": true, "analysis": { ... } }` as above.

| Status | When | Body |
|---|---|---|
| 200 | Analysed | `{ ok: true, analysis }` |
| 400 | Missing, non-string, under 20 or over 8,000 characters | `{ ok: false, error }` |
| 429 | More than 12 requests a minute from one IP | `{ ok: false, error }` |
| 500 | Unexpected failure | `{ ok: false, error }` |

The request text is never logged and never persisted server-side.

### `GET /api/health`

```json
{ "ok": true, "status": "up", "modelConfigured": true, "model": "openai/gpt-oss-120b", "engine": "openrouter" }
```

### `GET /api/analyze`

Returns the endpoint description and expected body shape, useful when checking a deployment by hand.

## Editing, corrections and history

**Split** is offered when a point's verified quote breaks into two clauses on `, and`, ` and `, `;` or `. `. Each
half keeps its own evidence range, so both remain verifiable.

**Merge with next** is offered when the following point shares its type and has evidence. The text is joined, the
evidence ranges are unioned, and any non-confirmed half makes the merged point `Unclear`.

**Every edit is logged** — wording, label, split, merge, add, delete — with the previous object stored so it can be
restored. Reverting a split restores the original point and removes both halves; reverting a merge restores both.
The log is exported with the internal brief and never with the client document.

**History** keeps the last 20 briefs in `localStorage`, each with up to 5 versions. The open brief is saved 800 ms
after it changes and flushed before switching, so work is never lost by clicking away. Opening an older version
loads it as a separate brief rather than overwriting the current one, which is what makes the correction history
navigable instead of just accumulating.

## Export

| Output | Contains | Excludes |
|---|---|---|
| Internal brief (screen, Markdown, PDF) | Confirmed and open points, evidence quotes, impact lines, severity, corrections log, gap statement | Nothing |
| Client-safe brief (screen, Markdown, PDF) | Confirmed scope by type, TBC list, checklist, questions | Evidence quotes, reasoning, severity, corrections, engine or model names |

Both render from the same analysis object, so an edit appears in both and the two cannot drift apart. Printing
uses an A4 stylesheet (`@page` 14 mm margins, break-inside avoided on list items), so the browser's "Save as PDF"
produces a clean document with selectable text and no external font dependencies.

## Testing

```bash
npm test
```

38 tests, all offline, no API key required. Grouped by the claim each protects:

**Evidence**
- exact phrases are found and mapped back to source offsets
- smart quotes, casing and whitespace are tolerated
- a miss is reported as a miss, never as a match
- `Rs. 60,000` is not split into two sentences
- a confirmed point with an absent quote is downgraded, with the reason recorded
- a confirmed point with a real quote stays confirmed
- every confirmed or unclear point in all three samples carries a quote present in the source
- evidence ranges never overlap and never run past the end of the source
- CRLF line endings keep offsets aligned

**Classification**
- vague wording is labelled and the term captured
- a missing deadline is reported; a stated one is not
- severity follows the vague group; cosmetic decisions generate no question

**Determinism**
- the rule engine returns identical output on repeat runs
- duplicate sentences do not become duplicate points
- questions stay unique and capped at ten

**Merging**
- overlapping engine and model points collapse into one
- the stricter label wins
- duplicate questions are dropped, new ones kept
- the engine still contributes when the model succeeds

**Editing**
- splitting yields two verified, disjoint halves
- revert restores the original point
- each edit appends exactly one log entry

**Coverage**
- a sentence that produces no point is reported rather than dropped

**Exports**
- the internal brief contains evidence quotes and the question list
- the client brief contains TBC and questions, and no evidence, reasoning or corrections

**API contract**
- 200 with a complete analysis, 400 on short or non-string input, 429 inside a burst

**Model path**
- fenced JSON is parsed
- a valid reply is used
- an invented quote inside a valid reply is still downgraded
- a malformed reply, HTTP error or schema violation falls back with a warning

**Robustness**
- markup in a request is returned as text and never rendered as HTML (also asserted by scanning the source for
  `dangerouslySetInnerHTML` and `innerHTML`)
- Devanagari and emoji input work
- the maximum allowed input length is accepted

## Design decisions

**The engine is a co-author, not a fallback.** It costs tens of milliseconds and no tokens, so it runs on every
request. Its failure mode is omission; the model's is invention. Running both and merging means each covers the
other's blind spot.

**Evidence as offsets, not strings.** A quote is located once and stored as `{start, end}`. That single decision
makes in-place highlighting, verification, split/merge and the coverage report possible; a stored string would
have to be re-searched every time and could drift from the source.

**Downgrade over delete.** A hallucinated quote is not silently removed. The point stays, labelled `Unclear`, with
the reason visible. Deleting it would hide the fact that the model tried to invent something.

**Silence is a bug.** A rule engine that ignores a sentence it does not recognise looks identical to one that
found nothing there. Reporting unread sentences makes the difference visible, and it is the only check that
catches the engine's own weakness.

**Missing decisions come from a catalogue.** A model asked "what is missing" produces a different plausible list
every time. Thirteen named decisions, each with a predicate over the request, give a repeatable answer — and the
predicate is what stops the tool reporting a gap the client already addressed.

**One analysis, two documents.** The document a freelancer thinks with and the document they send a client are
not the same document. Generating both from one object avoids maintaining two versions by hand and prevents the
sent scope from disagreeing with the working copy.

**No database, no accounts.** Client-side state, `localStorage` and local history. Nothing to retain means nothing
to leak, and the privacy claim is structural rather than a policy.

**Framework-free handler.** `handleAnalyze()` is plain JavaScript, so validation, rate limiting and error shapes
are tested without booting Next.js — the part most likely to break is the part under direct test.

**Print, not a PDF library.** A print stylesheet on real DOM keeps the bundle small, the text selectable, and the
output readable in any browser without embedding fonts.

## Responsible design

- **Privacy.** The request text is used for one analysis call and is not logged or persisted server-side. Drafts,
  history and corrections live in `localStorage` and can be cleared at any time. The landing screen warns against
  pasting information the user is not authorised to share.
- **Security.** The provider key is read from the server environment only and never reaches the client. Input is
  length-limited and type-checked, model replies are schema-validated, and the endpoint is rate limited.
- **Transparency.** Every point shows its source phrase and whether the quote was verified. The engine and model
  are named on every brief. The coverage report states what the tool ignored.
- **Human oversight.** Nothing is exported without the user's action, every field is editable, every correction is
  logged and reversible, and the brief carries a footer stating it is a scoping aid, not a contract.
- **AI limits, stated in the product.** The "How it works" dialog says plainly what the tool will not do.

## Accessibility

- Semantic landmarks, labelled controls and a visible focus ring throughout.
- Tabs use `role="tablist"` and `aria-selected`; evidence highlights are focusable and respond to Enter and Space.
- Results sit in an `aria-live="polite"` region so a screen reader announces a new analysis.
- Colour is never the only signal: every status badge carries its label, every verified quote carries its word.
- Empty, loading, error, rate-limited and no-extraction states all have written copy rather than silence.
- The layout collapses to one column on a phone and the brief prints on A4.

## Known limitations

- The rule engine is vocabulary-driven: unusual trade terms, non-English requests and heavy Hinglish are
  under-extracted. Those sentences now appear in the coverage report instead of vanishing, and the model path
  handles them better.
- Evidence matching is normalised string matching, not semantic. A paraphrase sharing no words with the source is
  reported as unverified.
- The model path needs a provider key and a model that is not reasoning-only. Free tiers are rate limited and can
  be busy; the engine answers when they are, and the interface says why.
- The missing-decisions catalogue is weighted towards web builds. A mobile-app or design-only request gets fewer
  relevant rows.
- Ambiguity detection flags some useful words as vague, for example "responsive". That is deliberate — the
  follow-up question then asks which devices — but it can feel noisy on a well-written request.
- One request at a time, no accounts, no server-side persistence. History is per browser and per device.
- Rate limiting is in-memory and per instance; on serverless hosting each instance counts separately.
- History is capped at 20 briefs with 5 versions each, to stay inside the browser storage quota.

## Roadmap

1. **Sentence-level alignment with an audit trail.** Evidence aligned to clause boundaries, points split and
   merged at any boundary, and a correction log exported with the brief so the client-facing document can show
   what was clarified and by whom.
2. **A calibration harness.** A labelled set of realistic requests with expected points, and a reported precision,
   recall, quote-verification rate and vague-term detection figure, committed to the repository.
3. **A client answer loop.** Paste the client's reply, close answered questions, turn matching TBC fields into
   confirmed points with the new message as evidence, and version the brief so the change is visible.

Deliberately out of scope: accounts, team collaboration, server-side saved projects, shareable links, and
multi-language extraction. Each would require storing client data, which this tool is designed not to do.

## Dependencies and disclosure

Runtime: `next`, `react`, `react-dom`, `zod`, `clsx`, `tailwind-merge`.
Build: `tailwindcss`, `postcss`, `autoprefixer`.
External services: OpenRouter or Groq (optional, model configurable). No analytics, no font CDN, no tracking, no
cookies.

- No template, starter kit or boilerplate was used. The project was scaffolded by hand in this repository.
- The UI primitives are written in the shadcn/ui style (Tailwind plus a `cn()` helper) rather than generated with
  the shadcn CLI, so there is no Radix dependency and no unused component code.
- AI-assisted development is disclosed: an AI coding assistant was used during the build for scaffolding, test
  writing and review. All product decisions, vocabulary, prompt rules and checks were specified for this project,
  and every claim in this README is backed by a test in `tests/`.