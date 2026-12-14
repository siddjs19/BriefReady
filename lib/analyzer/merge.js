// lib/analyzer/merge.js
import { locateEvidence, normalizeText } from "./text.js";

const STRICTNESS = { confirmed: 0, unclear: 1, missing: 2 };
const key = (text) => normalizeText(text).replace(/[^a-z0-9]/g, "").slice(0, 60);

function overlaps(a, b) {
  return Boolean(a && b && a.start < b.end && b.start < a.end);
}

export function mergeRaw(base, extra, sourceText) {
  const points = base.requirements.map((item) => ({
    ...item,
    _range: item.evidence ? locateEvidence(sourceText, item.evidence) : null,
  }));

  for (const item of extra.requirements || []) {
    const range = item.evidence ? locateEvidence(sourceText, item.evidence) : null;
    const match = points.find((existing) => overlaps(existing._range, range) || key(existing.text) === key(item.text));

    if (!match) {
      points.push({ ...item, _range: range });
      continue;
    }

    match.status = STRICTNESS[item.status] > STRICTNESS[match.status] ? item.status : match.status;
    match.text = item.text.length > match.text.length ? item.text : match.text;
    match.vagueTerms = [...new Set([...(match.vagueTerms || []), ...(item.vagueTerms || [])])];
    match.note = match.note || item.note || null;
  }

  const questions = [...base.questions];
  for (const question of extra.questions || []) {
    if (!questions.some((existing) => key(existing.text) === key(question.text))) questions.push(question);
  }

  return {
    projectTitle: extra.projectTitle || base.projectTitle || null,
    summary: base.summary,
    category: base.category,
    requirements: points.map(({ _range, ...rest }) => rest),
    questions,
  };
}
