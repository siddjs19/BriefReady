/**
 * Deterministic analysis engine.
 *
 * Runs with no API key and no network. It is the reference implementation of the
 * product rules: every point it reports is either quoted from the request or
 * declared as a decision the request never settles. It never writes a sentence
 * the client did not write, apart from fixed question templates.
 *
 * The OpenRouter engine (lib/analyzer/openrouter.js) returns the same raw shape,
 * so both paths share the finalise step and the same evidence checks.
 */

import {
  CONSTRAINT_TERMS,
  DATE_PATTERNS,
  DECISION_CATALOGUE,
  DELIVERABLE_TERMS,
  DEPENDENCY_PATTERNS,
  FEATURE_VERBS,
  MONEY_PATTERNS,
  RESPONSIBILITY_PATTERNS,
  VAGUE_GROUP_QUESTION,
  VAGUE_TERMS,
} from "./lexicon.js";
import { splitSegments, tidyStatement } from "./text.js";

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Word-boundary match that tolerates hyphens inside the term. */
function hasTerm(text, term) {
  const re = new RegExp(`(?<![\\w-])${escapeRe(term)}(?![\\w-])`, "i");
  return re.test(text);
}

function findVagueTerms(text) {
  const found = [];
  for (const entry of VAGUE_TERMS) {
    if (entry.requiresNoun && !/\bsome\s+\w+/i.test(text)) continue;
    if (hasTerm(text, entry.term)) {
      found.push({ term: entry.term, group: entry.group });
    }
  }
  // Drop sub-phrases when a longer term already covers them ("high quality" vs "quality").
  return found.filter(
    (f) => !found.some((o) => o !== f && o.term.includes(f.term) && o.term.length > f.term.length)
  );
}

const OPEN_ENDED = /\b(not sure|maybe|tbd|to be decided|to be confirmed|if possible|as needed|as required|depends|will share|will send|we'll share|we'll send|send later|later|not yet|open to|etc)\b/i;

const TYPE_ORDER = ["dependency", "responsibility", "date", "constraint", "feature", "deliverable"];

function scoreTypes(text) {
  const scores = {
    deliverable: 0,
    feature: 0,
    constraint: 0,
    date: 0,
    dependency: 0,
    responsibility: 0,
  };

  if (DATE_PATTERNS.some((re) => re.test(text))) scores.date += 4;
  if (MONEY_PATTERNS.some((re) => re.test(text))) scores.constraint += 3;
  if (DEPENDENCY_PATTERNS.some((re) => re.test(text))) scores.dependency += 5;
  if (RESPONSIBILITY_PATTERNS.some((re) => re.test(text))) scores.responsibility += 5;

  const deliverableHits = DELIVERABLE_TERMS.filter((d) => hasTerm(text, d));
  scores.deliverable += Math.min(deliverableHits.length, 3) * 2;

  const constraintHits = CONSTRAINT_TERMS.filter((c) => hasTerm(text, c));
  scores.constraint += Math.min(constraintHits.length, 3);

  const verbHit = FEATURE_VERBS.some((v) => hasTerm(text, v));
  if (verbHit) scores.feature += 2;
  if (verbHit && deliverableHits.length) scores.feature += 1;

  let best = "deliverable";
  for (const key of TYPE_ORDER) {
    if (scores[key] > (scores[best] ?? 0)) best = key;
  }
  return { type: best, scores };
}

function buildNote(segment, vague, openEnded) {
  const notes = [];
  if (vague.length) {
    const list = vague.map((v) => `"${v.term}"`).join(", ");
    notes.push(`Vague wording: ${list}. The request does not define what this means in practice.`);
  }
  if (/\?\s*$/.test(segment.text)) {
    notes.push("Written as a question, so it is a decision to make rather than a stated requirement.");
  }
  if (openEnded) {
    notes.push("The wording leaves the detail open (\"later\", \"not sure\", \"if possible\" and similar).");
  }
  return notes.length ? notes.join(" ") : null;
}

function extractTitle(text, segments) {
  const nounMatch = text.match(/\b(website|web site|web app|web application|landing page|homepage|online store|e-?commerce store|store|shopify store|dashboard|mobile app|portfolio|blog)\b/i);
  let noun = nounMatch ? nounMatch[1].replace(/\s+/g, " ").toLowerCase() : null;

  const ownerMatch = text.match(
    /(?:for|of)\s+(?:our|a|an|the)\s+([a-z][a-z'&\- ]{2,28}?)(?=[.,;:\n]|\s+(?:website|web|site|store|app|that|which|and|with|but|so)\b)/i
  );
  let owner = ownerMatch ? ownerMatch[1].trim() : null;

  if (!owner) {
    const companyMatch = text.match(/\bwe(?:'re| are)\s+(?:a|an)\s+([a-z][a-z'&\- ]{3,34}?)(?=[.,;\n])/i);
    if (companyMatch) owner = companyMatch[1].trim();
  }

  const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
  if (owner && noun) return `${cap(owner)} \u2013 ${cap(noun)}`;
  if (owner) return cap(owner);
  if (noun) return cap(noun);
  const first = segments[0];
  return first ? `${tidyStatement(first.text).slice(0, 60).replace(/[.,;:]$/, "")}...` : null;
}

/**
 * @param {string} text raw client request
 * @returns {object} raw analysis (pre-finalise)
 */
export function deterministicAnalyze(text) {
  const segments = splitSegments(text);
  const requirements = [];
  const seen = new Set();

  for (const segment of segments) {
    const body = segment.text;
    if (body.length < 8) continue;
    if (/^(hi|hello|hey|dear|regards|thanks|thank you|cheers)\b/i.test(body) && body.length < 40) continue;

    // Skip pure context lines ("We are a small logistics company.") - they carry no requirement.
    if (/^(we|i)\s*('re|are|am)\s+(a|an|the)\b/i.test(body)) continue;

    const vague = findVagueTerms(body);
    const openEnded = OPEN_ENDED.test(body);
    const { type, scores } = scoreTypes(body);
    if (Object.values(scores).every((v) => v === 0) && !vague.length) continue;
    const statement = tidyStatement(body);
    if (!statement) continue;

    const key = statement.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 60);
    if (seen.has(key)) continue;
    seen.add(key);

    const isQuestion = /\?\s*$/.test(body);
    const status = vague.length || openEnded || isQuestion ? "unclear" : "confirmed";

    // Keep the quote verbatim but drop a greeting prefix, which is not part of the requirement.
    const evidenceText = body.replace(/^(hi|hello|hey|dear)\b[^,]{0,20},\s*/i, "").trim() || body;

    requirements.push({
      type,
      text: statement,
      status,
      evidence: evidenceText,
      note: buildNote(segment, vague, openEnded),
      vagueTerms: vague.map((v) => v.term),
      vagueGroups: [...new Set(vague.map((v) => v.group))],
    });
  }

  // Decisions the request never settles.
  const missing = DECISION_CATALOGUE.filter((d) => !d.detect(text))
    .sort((a, b) => a.priority - b.priority)
    .slice(0, 6);

  for (const decision of missing) {
    requirements.push({
      type: "decision",
      text: decision.label,
      status: "missing",
      evidence: null,
      note: decision.why,
      vagueTerms: [],
      vagueGroups: [],
      decisionKey: decision.key,
      question: decision.question,
      priority: decision.priority,
    });
  }

  // Questions, in priority order.
  const questions = [];
  const pushQuestion = (q) => {
    const key = q.text.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 50);
    if (questions.some((existing) => existing.key === key)) return;
    questions.push({ ...q, key });
  };

  const vagueGroupPriority = {
    deadline: 1,
    scope: 1,
    approx: 2,
    design: 1,
    open: 1,
    speed: 2,
    quality: 2,
    devices: 2,
    seo: 2,
    reference: 2,
    usability: 2,
  };

  // One question per vague-wording group, so five design words do not become five questions.
  const vagueByGroup = new Map();
  for (const req of requirements) {
    if (req.status !== "unclear") continue;
    for (const term of req.vagueTerms) {
      const group = VAGUE_TERMS.find((v) => v.term === term)?.group || "open";
      if (!vagueByGroup.has(group)) vagueByGroup.set(group, []);
      if (!vagueByGroup.get(group).includes(term)) vagueByGroup.get(group).push(term);
    }
  }

  for (const [group, terms] of vagueByGroup) {
    const phrase =
      terms.length === 1
        ? terms[0]
        : `${terms.slice(0, -1).join(", ")} and ${terms[terms.length - 1]}`;
    const template = VAGUE_GROUP_QUESTION[group] || VAGUE_GROUP_QUESTION.open;
    pushQuestion({
      text: template(phrase),
      priority: vagueGroupPriority[group] || 2,
      reason: `The request uses ${terms.map((t) => `"${t}"`).join(", ")} without defining ${terms.length > 1 ? "them" : "it"}.`,
    });
  }

  // Open wording that is not a vague adjective still needs one question each.
  for (const req of requirements) {
    if (req.status !== "unclear" || req.vagueTerms.length) continue;
    pushQuestion({
      text: `You mentioned "${req.text.replace(/[.!?]$/, "")}" - can you confirm the exact detail so it can be treated as a fixed requirement?`,
      priority: 2,
      reason: "The wording leaves the detail open.",
      requirementText: req.text,
    });
  }

  for (const decision of missing) {
    pushQuestion({
      text: decision.question,
      priority: decision.priority,
      reason: decision.why,
      requirementText: decision.label,
    });
  }

  const ordered = questions
    .sort((a, b) => a.priority - b.priority)
    .slice(0, 10)
    .map((q, i) => ({ id: `q-${i + 1}`, text: q.text, priority: q.priority, reason: q.reason, requirementText: q.requirementText || null }));

  const confirmed = requirements.filter((r) => r.status === "confirmed").length;
  const unclear = requirements.filter((r) => r.status === "unclear").length;

  return {
    projectTitle: extractTitle(text, segments),
    summary: `${requirements.length} points were read from the request. ${confirmed} ${confirmed === 1 ? "is" : "are"} stated plainly, ${unclear} ${unclear === 1 ? "rests" : "rest"} on wording that is not precise enough to build from, and ${missing.length} ${missing.length === 1 ? "decision is" : "decisions are"} not settled anywhere in the text.`,
    requirements,
    questions: ordered,
    engine: "deterministic",
  };
}
