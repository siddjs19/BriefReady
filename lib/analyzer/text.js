/**
 * Text utilities: normalisation, sentence segmentation and evidence location.
 * Everything here is deterministic and dependency-free so it can be unit tested.
 */

const CHAR_MAP = {
  "\u2018": "'", "\u2019": "'", "\u201A": "'", "\u201B": "'",
  "\u201C": '"', "\u201D": '"', "\u201E": '"', "\u00AB": '"', "\u00BB": '"',
  "\u2013": "-", "\u2014": "-", "\u2212": "-", "\u00A0": " ",
  "\u2026": "...", "\u00B7": " ",
};

/** Lower-cases text, folds smart punctuation, collapses whitespace, keeping a map back to the source. */
export function normalizeWithMap(text) {
  const map = [];
  let norm = "";
  let lastWasSpace = true;
  for (let i = 0; i < text.length; i++) {
    const raw = text[i];
    const folded = CHAR_MAP[raw] || raw;
    for (const ch of folded) {
      const lower = ch.toLowerCase();
      if (/\s/.test(lower)) {
        if (!lastWasSpace) {
          norm += " ";
          map.push(i);
          lastWasSpace = true;
        }
      } else {
        norm += lower;
        map.push(i);
        lastWasSpace = false;
      }
    }
  }
  // trim trailing space so offsets stay tight
  while (norm.endsWith(" ")) {
    norm = norm.slice(0, -1);
    map.pop();
  }
  return { norm, map };
}

/** Normalises a short string the same way, without a map. */
export function normalizeText(text) {
  return normalizeWithMap(text || "").norm;
}

/**
 * Locates a quoted phrase inside the source text.
 * Returns { start, end, verified, score } in original-text offsets, or null.
 * `verified` is true only for an exact (normalised) substring match.
 */
export function locateEvidence(source, quote) {
  if (!source || !quote || !quote.trim()) return null;
  const { norm, map } = normalizeWithMap(source);
  const q = normalizeText(quote).trim();
  if (!q) return null;

  const idx = norm.indexOf(q);
  if (idx !== -1) {
    return { start: map[idx], end: map[idx + q.length - 1] + 1, verified: true, score: 1 };
  }

  // Fuzzy fallback: best matching sentence, accepted only above a similarity floor.
  const tokens = q.split(" ").filter((t) => t.length > 2);
  if (tokens.length === 0) return null;
  let best = null;
  for (const seg of splitSegments(source)) {
    const segNorm = normalizeText(seg.text);
    if (!segNorm) continue;
    const hits = tokens.filter((t) => segNorm.includes(t)).length;
    const score = hits / tokens.length;
    if (!best || score > best.score) {
      best = { ...seg, score };
    }
  }
  if (best && best.score >= 0.6) {
    return { start: best.start, end: best.end, verified: false, score: Number(best.score.toFixed(2)) };
  }
  return null;
}

/** Splits text into sentence-ish segments, preserving original offsets. */
export function splitSegments(text) {
  const segments = [];
  const lineRe = /[^\n]+/g;
  let lineMatch;
  while ((lineMatch = lineRe.exec(text)) !== null) {
    const lineStart = lineMatch.index;
    const line = lineMatch[0];
    const sentenceRe = /[^.!?]+[.!?]*/g;
    let sentMatch;
    let pendingStart = null;
    let pendingText = "";
    while ((sentMatch = sentenceRe.exec(line)) !== null) {
      let raw = sentMatch[0];
      let offset = lineStart + sentMatch.index;
      // Do not split after an abbreviation or inside a number: "Rs. 60,000", "e.g. this".
      if (pendingText) {
        raw = pendingText + raw;
        offset = pendingStart;
        pendingText = "";
      }
      if (/\b(rs|mr|mrs|ms|dr|e\.g|i\.e|etc|approx|no|vs|fig)\.\s*$/i.test(raw) && sentMatch.index + raw.length < line.length) {
        pendingStart = offset;
        pendingText = raw;
        continue;
      }
      // strip a leading bullet marker, keeping offsets aligned
      const bullet = raw.match(/^(\s*(?:[-*\u2022]|\d+[.)])\s+)/);
      if (bullet) {
        raw = raw.slice(bullet[0].length);
        offset += bullet[0].length;
      }
      const lead = raw.length - raw.trimStart().length;
      const body = raw.trim();
      if (body.length >= 3 && /[a-zA-Z]/.test(body)) {
        segments.push({ text: body, start: offset + lead, end: offset + lead + body.length });
      }
    }
    if (pendingText) {
      const body = pendingText.trim();
      if (body.length >= 3) {
        segments.push({ text: body, start: pendingStart, end: pendingStart + body.length });
      }
      pendingText = "";
    }
  }
  return segments;
}

/** Conservative clean-up of a quoted sentence for display. Never adds facts. */
export function tidyStatement(text) {
  let out = text.trim().replace(/\s+/g, " ");
  out = out.replace(/^(hi|hello|hey|dear)\b[^,]{0,20},\s*/i, "");
  out = out.replace(/^(so|and|also|ok|okay|well),?\s+/i, "");
  out = out.replace(/^(we|i)\s+(would\s+)?(really\s+)?(need|want|require|are looking for|'d like|would like)\s+(a|an|the)?\s*/i, "");
  out = out.replace(/^(can|could|would)\s+you\s+(please\s+)?/i, "");
  out = out.replace(/^please\s+/i, "");
  out = out.replace(/^(we|i)\s+(also\s+)?(need|want)\s+/i, "");
  out = out.replace(/^(it|this|the site|the website|the page)\s+(to\s+)?(?=(look|feel|be|have|work)\b)/i, "");
  out = out.replace(/^(a|an|the)\s+(site|website)\s+that\s+/i, "");
  out = out.replace(/\s+/g, " ").trim();
  if (out.length > 0) out = out[0].toUpperCase() + out.slice(1);
  return out;
}

/** True when the two ranges overlap. */
export function overlaps(a, b) {
  return a.start < b.end && b.start < a.end;
}

/** Resolves overlapping evidence ranges so the source pane can render cleanly. */
export function nonOverlapping(ranges) {
  const sorted = [...ranges].sort((a, b) => a.start - b.start || b.end - a.end);
  const out = [];
  for (const r of sorted) {
    if (out.length && overlaps(out[out.length - 1], r)) {
      const prev = out[out.length - 1];
      if (r.end > prev.end && prev.ownerIds) prev.ownerIds.push(...(r.ownerIds || []));
      continue;
    }
    out.push(r);
  }
  return out;
}

/** The sentence segment that contains a range, for context around a phrase-level quote. */
export function sentenceAt(source, range) {
  if (!range) return null;
  const segments = splitSegments(source);
  let fallback = null;
  for (const seg of segments) {
    if (seg.start <= range.start && seg.end >= range.end) return { start: seg.start, end: seg.end };
    if (!fallback && seg.start <= range.start && seg.end > range.start) {
      fallback = { start: seg.start, end: seg.end };
    }
  }
  return fallback;
}
