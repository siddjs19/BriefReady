/** Pure edit operations on an analysis. Used by the UI and tested directly. */

const CLAUSE_RE = /,\s*and\s+|\s+and\s+|;|\.\s+/gi;

const LABEL = { text: "Wording edited", label: "Label changed", split: "Point split", merge: "Points merged", add: "Point added", delete: "Point deleted", revert: "Change reverted" };

export function logChange(analysis, entry) {
  const log = analysis.log || [];
  return {
    ...analysis,
    log: [...log, { id: `c-${Date.now().toString(36)}-${log.length}`, at: new Date().toISOString(), ...entry }],
  };
}

/** Clause ranges inside a verified quote, mapped back to source offsets. */
export function clauseRanges(requirement) {
  const base = requirement.evidenceRanges?.[0] || requirement.evidenceRange;
  if (!base || !requirement.evidence || !requirement.evidenceVerified) return [];
  const text = requirement.evidence;
  const out = [];
  let cursor = 0;
  CLAUSE_RE.lastIndex = 0;
  let m;
  while ((m = CLAUSE_RE.exec(text)) !== null) {
    const end = m.index;
    if (end > cursor) out.push({ start: base.start + cursor, end: base.start + end, text: text.slice(cursor, end).trim() });
    cursor = m.index + m[0].length;
  }
  if (cursor < text.length) {
    out.push({ start: base.start + cursor, end: base.start + text.length, text: text.slice(cursor).trim() });
  }
  return out.filter((c) => c.text.length > 3);
}

export function canSplit(requirement) {
  return clauseRanges(requirement).length >= 2;
}

export function splitRequirement(analysis, id) {
  const list = analysis.requirements;
  const index = list.findIndex((r) => r.id === id);
  if (index < 0) return analysis;
  const parent = list[index];
  const parts = clauseRanges(parent);
  if (parts.length < 2) return analysis;

  const stamp = Date.now().toString(36);
  const children = parts.map((part, i) => ({
    ...parent,
    id: `${parent.id}s${i + 1}${stamp}`,
    text: part.text.charAt(0).toUpperCase() + part.text.slice(1),
    evidence: part.text,
    evidenceRange: { start: part.start, end: part.end },
    evidenceRanges: [{ start: part.start, end: part.end }],
    origin: "user",
  }));

  const requirements = [...list];
  requirements.splice(index, 1, ...children);
  return logChange({ ...analysis, requirements }, {
    type: "split",
    requirementId: id,
    before: [parent],
    after: children.map((c) => c.id),
  });
}

export function canMerge(analysis, id) {
  const list = analysis.requirements;
  const i = list.findIndex((r) => r.id === id);
  if (i < 0 || i + 1 >= list.length) return false;
  const a = list[i];
  const b = list[i + 1];
  return a.type === b.type && Boolean(a.evidence) && Boolean(b.evidence);
}

export function mergeWithNext(analysis, id) {
  if (!canMerge(analysis, id)) return analysis;
  const list = analysis.requirements;
  const i = list.findIndex((r) => r.id === id);
  const a = list[i];
  const b = list[i + 1];

  const merged = {
    ...a,
    id: `${a.id}m${Date.now().toString(36)}`,
    text: `${a.text.replace(/[.]$/, "")}, ${b.text.charAt(0).toLowerCase()}${b.text.slice(1)}`,
    evidence: [a.evidence, b.evidence].filter(Boolean).join(" "),
    evidenceRanges: [...(a.evidenceRanges || []), ...(b.evidenceRanges || [])].sort((x, y) => x.start - y.start),
    evidenceVerified: a.evidenceVerified && b.evidenceVerified,
    status: a.status === "confirmed" && b.status === "confirmed" ? "confirmed" : "unclear",
    vagueTerms: [...new Set([...(a.vagueTerms || []), ...(b.vagueTerms || [])])],
    severity: a.severity || b.severity || null,
    impact: a.impact || b.impact || null,
    origin: "user",
  };
  merged.evidenceRange = merged.evidenceRanges[0] || null;

  const requirements = [...list];
  requirements.splice(i, 2, merged);
  return logChange({ ...analysis, requirements }, {
    type: "merge",
    requirementId: merged.id,
    before: [a, b],
    after: [merged.id],
  });
}

export function revertChange(analysis, logId) {
  const log = analysis.log || [];
  const entry = log.find((e) => e.id === logId);
  if (!entry) return analysis;

  const removed = new Set(entry.after || []);
  const anchorId = (entry.after || [])[0];
  const originalIds = analysis.requirements.map((r) => r.id);
  const anchorIdx = anchorId ? originalIds.indexOf(anchorId) : originalIds.length;
  const survivorsBefore = originalIds
    .slice(0, Math.max(0, anchorIdx))
    .filter((rid) => !removed.has(rid)).length;

  const requirements = analysis.requirements.filter((r) => !removed.has(r.id));
  requirements.splice(survivorsBefore, 0, ...(entry.before || []));

  return { ...analysis, requirements, log: log.filter((e) => e.id !== logId) };
}

export { LABEL as CORRECTION_LABEL };
