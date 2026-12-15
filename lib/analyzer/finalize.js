/**
 * Turns a raw analysis into the object the UI renders.
 *
 * A point marked "confirmed" must have a quote present in the request. If it cannot
 * be found, the point is downgraded to "unclear" and the reason is recorded.
 */
import { GROUP_SEVERITY, IMPACT, SEVERITY_RANK } from "./severity.js";
import { locateEvidence, normalizeText, sentenceAt, splitSegments } from "./text.js";
import { findVagueTerms } from "./fallback.js";
import { VAGUE_TERMS } from "./lexicon.js";

const TYPE_LABEL = {
  deliverable: "Deliverable",
  feature: "Feature",
  constraint: "Constraint",
  date: "Date",
  dependency: "Dependency",
  responsibility: "Responsibility",
  decision: "Open decision",
};

function dedupe(items) {
  const seen = new Set();
  const out = [];
  for (const item of items) {
    const key = normalizeText(item.text).replace(/[^a-z0-9]/g, "").slice(0, 70);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

export function finalizeAnalysis(raw, sourceText, meta) {
  const warnings = [...(meta.warnings || [])];

  const prepared = dedupe(
    (raw.requirements || []).map((item) => ({
      type: item.type,
      text: item.text.trim(),
      status: item.status === "missing" ? "missing" : item.status,
      evidence: item.evidence && item.evidence.trim() ? item.evidence.trim() : null,
      note: item.note ? item.note.trim() : null,
      vagueTerms: Array.isArray(item.vagueTerms) ? item.vagueTerms.filter(Boolean).slice(0, 8) : [],
      severity: item.severity || null,
      impact: item.impact || null,
    }))
  );

  const requirements = prepared.map((item, index) => {
    const range = item.evidence ? locateEvidence(sourceText, item.evidence) : null;
    const sentence = range ? sentenceAt(sourceText, range) : null;
    let status = item.status;
    let note = item.note;

    if (status === "confirmed" && !range) {
      status = "unclear";
      note = [
        note,
        "The supporting phrase could not be found in the request text, so this point is not treated as confirmed.",
      ]
        .filter(Boolean)
        .join(" ");
    }

    if (status !== "missing" && !item.evidence) {
      status = "unclear";
      note = [note, "No supporting phrase was supplied for this point."].filter(Boolean).join(" ");
    }

    const found = item.vagueTerms?.length
      ? item.vagueTerms.map((term) => ({ term, group: VAGUE_TERMS.find((v) => v.term === term)?.group }))
      : item.evidence
        ? findVagueTerms(item.evidence)
        : [];

    const vagueTerms = found.map((v) => v.term);
    const severity =
      status === "confirmed" ? null : item.severity || GROUP_SEVERITY[found[0]?.group] || "estimate";

    return {
      id: `req-${index + 1}`,
      type: item.type,
      text: item.text,
      status,
      evidence: item.evidence,
      evidenceRange: range ? { start: range.start, end: range.end } : null,
      evidenceRanges: range ? [{ start: range.start, end: range.end }] : [],
      sentenceRange: sentence,
      evidenceVerified: Boolean(range && range.verified),
      vagueTerms,
      severity,
      impact: severity ? item.impact || IMPACT[severity] : null,
      note,
      origin: "auto",
    };
  });

    // Coverage: every clause should end up cited by a point. Whatever is left
  // over is a sentence the analysis ignored, which is otherwise invisible.
  const NOISE = /^(hi|hello|hey|dear|regards|thanks|thank you|cheers|best)\b/i;
  const CONTEXT = /^(we|i)\s*('re|are|am)\s+(a|an|the)\b/i;
  const clauses = splitSegments(sourceText).filter(
    (clause) => clause.text.length >= 8 && !NOISE.test(clause.text) && !CONTEXT.test(clause.text)
  );
  const isCovered = (clause) =>
    requirements.some((req) =>
      (req.evidenceRanges || []).some((range) => range.start < clause.end && range.end > clause.start)
    );
  const unread = clauses
    .filter((clause) => !isCovered(clause))
    .map((clause) => ({ start: clause.start, end: clause.end, text: clause.text }));

  const coverage = { total: clauses.length, covered: clauses.length - unread.length, unread };

  const questions = (raw.questions || [])
    .map((q, i) => ({
      id: `q-${i + 1}`,
      text: q.text.trim(),
      priority: Math.min(3, Math.max(1, Number(q.priority) || 2)),
      severity: q.severity || "estimate",
      reason: q.reason ? q.reason.trim() : null,
    }))
    .sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || a.priority - b.priority)
    .slice(0, 10);

  const checklist = [];
  for (const req of requirements) {
    if (req.type !== "deliverable" && req.type !== "feature") continue;
    if (req.status === "missing") continue;
    checklist.push({
      id: `c-${checklist.length + 1}`,
      text: req.text,
      status: req.status === "confirmed" ? "confirmed" : "tbc",
      requirementId: req.id,
    });
  }
  for (const req of requirements) {
    if (req.status !== "missing") continue;
    checklist.push({
      id: `c-${checklist.length + 1}`,
      text: `${req.text} - to be confirmed`,
      status: "tbc",
      requirementId: req.id,
    });
  }

  const gaps = { estimate: 0, start: 0, acceptance: 0, cosmetic: 0 };
  for (const req of requirements) {
    if (req.status !== "confirmed" && req.severity && gaps[req.severity] !== undefined) gaps[req.severity] += 1;
  }
  gaps.statement = gaps.estimate
    ? `${gaps.estimate} answer${gaps.estimate === 1 ? "" : "s"} needed before this can be estimated.`
    : "Nothing is blocking an estimate.";

  if (requirements.every((r) => !r.evidence)) {
    warnings.push(
      "No requirement could be read from this text. Check that you pasted the client's message rather than a placeholder."
    );
  }

  const stats = {
    confirmed: requirements.filter((r) => r.status === "confirmed").length,
    unclear: requirements.filter((r) => r.status === "unclear").length,
    missing: requirements.filter((r) => r.status === "missing").length,
    evidenceVerified: requirements.filter((r) => r.evidence && r.evidenceVerified).length,
    evidenceChecked: requirements.filter((r) => Boolean(r.evidence)).length,
    questions: questions.length,
  };

  const titleText = (raw.projectTitle ?? raw.title ?? "").trim();
  const title = titleText || null;

  const summary =
    raw.summary && raw.summary.trim()
      ? raw.summary.trim()
      : `${requirements.length} points were read from the request: ${stats.confirmed} confirmed, ${stats.unclear} unclear and ${stats.missing} not settled by the text.`;

  return {
    meta: {
      engine: meta.engine,
      engineLabel:
        meta.engine === "openrouter"
          ? meta.mode === "hybrid"
            ? "Language model + rule engine"
            : `Language model${meta.provider ? ` (${meta.provider})` : ""}`
          : "Built-in rule engine (no model call)",
      model: meta.model || null,
      generatedAt: new Date().toISOString(),
      durationMs: meta.durationMs || 0,
      warnings,
    },
    source: { text: sourceText, chars: sourceText.length, words: sourceText.trim().split(/\s+/).filter(Boolean).length },
    project: { title, titleStatus: title ? "confirmed" : "missing", summary },
    category: raw.category || null,
    requirements,
    questions,
    checklist,
    gaps,
    stats,
    coverage
  };
}

export { TYPE_LABEL };
