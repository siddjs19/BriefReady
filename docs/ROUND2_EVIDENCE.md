# Round 2 — evidence against the judging criteria

Round 2 is scored out of 100 on five criteria. This page maps each one to something you can click or run.
It is a map, not a score claim.

```
Core workflow runs end to end .... 30
Technical depth and reliability .. 25
Progress against the plan ........ 20
The three improvements named ..... 15
Usability so far ................. 10
```

## Run it in two minutes

```bash
npm install
npm run dev
```

No API key required — the deterministic engine is the default. Open `http://localhost:3000`.

## Judge walkthrough (about three minutes)

1. **`/`** — read the one-line promise. Click the sample chip **"Bakery site (vague)"**, then **Analyse request**
   (or ⌘/Ctrl + Enter).
2. **Left pane** — the client's message, untouched, with five phrases highlighted. Hover one, click it: the
   matching point is selected on the right. This is the evidence pairing.
3. **Right pane, Requirements** — 12 points, each labelled `Confirmed` / `Unclear` / `Missing`, each with the quote
   it came from and a green "quote verified" mark. The header reads **6/6 quotes verified**.
4. **Click any status dropdown** and change a point from Unclear to Confirmed. **Edit any requirement text.** Delete
   one. Add one. The checklist and stats update as you go — those are the user correction controls.
5. **Questions tab** — 10 prioritised questions, blocking first. Tick one as asked, edit another, **Copy all**.
6. **Checklist tab** — deliverables with `TBC` rows for the decisions the request never settles.
7. **Brief tab** — the document as it will print. **Print / PDF** produces a clean A4 brief with a footer
   disclaimer. **Copy brief** puts Markdown on the clipboard.
8. **`/?demo=dashboard`** — the second sample shows the other half of the behaviour: 6 confirmed points, one
   unclear point, 6 open decisions. **`/?demo=bakery&tab=questions`** deep-links straight to a tab.

## Criterion 1 — Core workflow runs end to end (30)

The published requirement is: one pasted request → an editable brief that shows what is confirmed and what needs
the client's answer, with the original wording beside it, without presenting assumptions as facts.

| Required behaviour | Where it happens | Verify by |
|---|---|---|
| One pasted request as the core input | `components/Workspace.js` → `POST /api/analyze` | Paste anything; 20–8,000 characters |
| Original wording displayed alongside the review | `components/SourcePane.js` | Left pane, sticky, read-only |
| Extract deliverables, features, constraints, dates, responsibilities | `lib/analyzer/fallback.js`, `lib/analyzer/lexicon.js` | Sample 2 shows all six types |
| Label each point Confirmed / Unclear / Missing | `lib/analyzer/finalize.js` | Status chips + filter row |
| Cite the phrase for confirmed and unclear items | evidence ranges on every point | "show in request" scrolls to the phrase |
| Flag vague terms (modern, simple, ASAP) | `VAGUE_TERMS` — 74 terms | Bakery sample flags modern, clean, professional, quickly, fast, SEO friendly, around, not sure |
| Identify decisions the request does not settle | `DECISION_CATALOGUE` — 13 entries | 6 reported on the bakery sample |
| Editable brief and checklist, unresolved fields marked TBC | `RequirementList.js`, `ChecklistPanel.js`, `BriefDocument.js` | Edit anything; TBC rows are labelled |
| Short prioritised question list, copyable | `components/QuestionsPanel.js` | "Copy all" |
| Edit and copy the result | everywhere + `lib/brief.js` | Copy brief / `.md` / Print → PDF |

## Criterion 2 — Technical depth and reliability (25)

**The central rule, enforced in code.** A point marked `Confirmed` must carry a quote that exists in the request.
`locateEvidence()` normalises both sides (case, smart quotes, whitespace) and maps the match back to original
offsets; if the quote cannot be found, `finalizeAnalysis()` downgrades the point to `Unclear` and records why.
This applies to the model's output too — see the test *"a valid model reply is used and its invented quote is
downgraded"*.

**Two engines, one contract.** Deterministic rule engine by default (offline, free, repeatable); OpenRouter model
when a key is set. Both emit the same raw shape and pass through the same finalise step, so the evidence checks
cannot diverge. Failure at any stage of the model path — network, 25 s timeout, prose instead of JSON, JSON that
fails Zod — falls back to the rule engine and surfaces a plain-language warning in the UI.

**Hardening that a judge can check:**

| Concern | Handling |
|---|---|
| Malformed model output | `RawAnalysis` Zod schema; rejected, not patched (`lib/analyzer/schema.js`) |
| Model timeout | `AbortController`, 25 s server, 60 s client |
| Oversized input | 20–8,000 characters, enforced server-side and in the textarea |
| Abuse | 12 requests/minute per IP (`lib/analyzer/handler.js`) |
| Secrets | key read from the server environment only; never in the bundle |
| Injection | the request is rendered as text; no `dangerouslySetInnerHTML` or `innerHTML` anywhere (tested) |
| Crash | React error boundary + route error page; the draft survives in `localStorage` |
| Offset safety | evidence ranges asserted inside the source, non-overlapping, aligned across CRLF |
| Determinism | the rule engine returns identical output on repeat runs (tested) |

**Tests: 32, all offline.** `npm test`. They cover evidence matching and misses, the downgrade rule, vague-term
labelling, missing-decision detection, quote presence across all samples, CRLF and Unicode, deduplication,
question caps, the API contract (200/400/429), the limiter, and all five model-path failure modes.

**Architecture write-up:** `docs/ARCHITECTURE.md`.

## Criterion 3 — Progress against the plan (20)

Round 1 promised a specific product. Nothing in that list is missing:

| Round 1 commitment | Status | Where |
|---|---|---|
| Next.js + React + JavaScript, App Router | Built | `app/` |
| Tailwind CSS, shadcn/ui-style components | Built (primitives authored locally, no Radix) | `components/ui.js` |
| Next.js Route Handlers for the API | Built | `app/api/analyze/route.js` |
| OpenRouter as the AI gateway, model configurable | Built | `lib/analyzer/openrouter.js` |
| Zod validation of structured model responses | Built | `lib/analyzer/schema.js` |
| PDF output | Built as print-to-PDF (the plan allowed either) | `app/globals.css`, `BriefDocument.js` |
| In-memory / client-side state, no accounts | Built | `Workspace.js` + `localStorage` |
| Seven-step workflow (submit → extract → evidence → classify → clarify → brief → export) | Built | the four tabs |
| Responsible design: privacy, security, transparency, oversight | Built | README §Responsible design, in-product dialog |
| Deployed link for judges | Not yet — needs your Vercel account | `docs/ARCHITECTURE.md` §Deployment |

## Criterion 4 — The three improvements named (15)

The Round 1 plan named three improvements for the final round. Each is already visible in this build, so Round 3
deepens working code instead of starting it.

| Improvement promised | What exists now | What Round 3 adds |
|---|---|---|
| 1. Stronger evidence alignment and user correction controls | Quotes stored as source offsets and highlighted in place; verified vs approximate marks; automatic downgrade when a quote is not found; every label, wording and point editable; points and questions can be added or removed | Sentence-level alignment instead of phrase-level; split/merge a point; keep a correction log; re-check after editing |
| 2. More reliable ambiguity and missing-information analysis | 74-term vague lexicon with grouped, answerable question templates; 13-entry catalogue of decisions a request must settle, reported only when absent; the same checks applied to the model's output | Per-project category templates; severity scoring; calibration against a labelled set of requests |
| 3. Improved PDF brief quality and usability | Dedicated A4 print stylesheet, document-shaped brief with letterhead, sections, checkbox list and footer disclaimer; Markdown copy and download; single-screen layout with source beside the review | Page-break control, brief templates, shareable link, saved revisions |

## Criterion 5 — Usability so far (10)

- One screen for the whole job: source on the left, review on the right, sticky header with the four actions.
- Sample requests one click away; `⌘/Ctrl + Enter` analyses; deep links (`?demo=`, `&tab=`) for demos.
- Every control labelled, tabs use `role="tablist"` / `aria-selected`, highlights are keyboard-focusable,
  results sit in an `aria-live` region, colour is never the only signal.
- Empty, loading, error, rate-limited and no-extraction states all have written copy instead of silence.
- Collapses to one column on a phone; the brief prints on A4.

## Still to do before submission

1. **Deploy** (Vercel: import repo, add `OPENROUTER_API_KEY`, deploy) and put the URL in the submission.
2. **Run the user-testing session** in `docs/USER_TESTING.md` with 3–5 freelancers and paste the filled sheet in.
   Until then the repo claims no user testing — the sheet is deliberately empty.
3. **Push the repository** and keep the commit history from the build window.
