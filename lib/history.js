const KEY = "briefready.history.v1";
const MAX_BRIEFS = 20;
const MAX_VERSIONS = 5;

export function loadHistory() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function persist(entries) {
  try {
    localStorage.setItem(KEY, JSON.stringify(entries));
    return entries;
  } catch {
    const trimmed = entries.slice(0, Math.max(1, Math.floor(entries.length / 2)));
    try {
      localStorage.setItem(KEY, JSON.stringify(trimmed));
    } catch {
      /* storage blocked */
    }
    return trimmed;
  }
}

export function saveBrief(analysis) {
  const id = analysis.meta.generatedAt;
  const entries = loadHistory();
  const index = entries.findIndex((entry) => entry.id === id);
  const snapshot = { at: new Date().toISOString(), analysis };
  const meta = {
    title: analysis.project.title || "Untitled request",
    engine: analysis.meta.engine,
    mode: analysis.meta.mode || null,
    stats: analysis.stats,
  };

  if (index === -1) {
    return persist(
      [{ id, at: snapshot.at, ...meta, versions: [snapshot] }, ...entries].slice(0, MAX_BRIEFS)
    );
  }

  const entry = entries[index];
  const current = entry.versions?.[0];
  if (current && JSON.stringify(current.analysis) === JSON.stringify(analysis)) return entries;

  const versions = [snapshot, ...(entry.versions || [])].slice(0, MAX_VERSIONS);
  const rest = entries.filter((existing) => existing.id !== id);
  return persist([{ ...entry, at: snapshot.at, ...meta, versions }, ...rest]);
}

export function removeBrief(id) {
  return persist(loadHistory().filter((entry) => entry.id !== id));
}

export function clearHistory() {
  return persist([]);
}
