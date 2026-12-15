"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import BriefDocument from "./BriefDocument.js";
import ChecklistPanel from "./ChecklistPanel.js";
import QuestionsPanel from "./QuestionsPanel.js";
import RequirementList from "./RequirementList.js";
import SourcePane from "./SourcePane.js";
import { Button, Card, cn, STATUS_STYLE, Tabs } from "./ui.js";
import { SAMPLE_REQUESTS } from "@/lib/samples.js";
import {
  buildBriefMarkdown,
  buildClientBriefMarkdown,
  buildQuestionsText,
  computeStats,
  deriveChecklist,
} from "@/lib/brief.js";
import { CORRECTION_LABEL, logChange, revertChange, splitRequirement, mergeWithNext } from "@/lib/edits.js";
import { loadHistory, saveBrief, removeBrief } from "@/lib/history.js";

const STORAGE_KEY = "briefready.workspace.v1";
const TAB_IDS = ["requirements", "questions", "checklist", "brief"];
const MIN_CHARS = 20;
const MAX_CHARS = 8000;

function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <span className="grid h-9 w-9 place-items-center rounded-lg bg-ink-950 text-[13px] font-bold tracking-tight text-white">
        BR
      </span>
      <span className="leading-tight">
        <span className="block text-[15px] font-semibold tracking-tight text-ink-950">BriefReady</span>
        <span className="block text-[11px] text-slate-500">Evidence-backed scoping</span>
      </span>
    </span>
  );
}

function EnginePill({ meta }) {
  if (!meta) {
    return (
      <span className="hidden items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 ring-1 ring-inset ring-slate-200 sm:inline-flex">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
        ready
      </span>
    );
  }
  const isModel = meta.engine === "openrouter";
  return (
    <span
      className={cn(
        "hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ring-inset sm:inline-flex",
        isModel ? "bg-indigo-50 text-indigo-700 ring-indigo-200" : "bg-white text-slate-600 ring-slate-200"
      )}
      title={meta.model ? `Model: ${meta.model}` : "No model call was made for this brief"}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", isModel ? "bg-indigo-500" : "bg-emerald-500")} aria-hidden="true" />
      {isModel ? `model · ${meta.model}` : "rule engine"}
    </span>
  );
}

function StatChip({ status, value, label }) {
  const style = STATUS_STYLE[status];
  return (
    <span className="inline-flex items-center gap-2 rounded-lg bg-white px-2.5 py-1.5 ring-1 ring-inset ring-slate-200">
      <span className={cn("h-2 w-2 rounded-full", style.dot)} aria-hidden="true" />
      <span className="text-sm font-semibold text-ink-900">{value}</span>
      <span className="text-[11px] text-slate-500">{label}</span>
    </span>
  );
}

function AboutDialog({ onClose }) {
  useEffect(() => {
    const onKey = (event) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink-950/40 p-4 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="about-title">
      <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <h2 id="about-title" className="font-serif text-2xl text-ink-950">
            How BriefReady works
          </h2>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close">
            Close
          </Button>
        </div>

        <ol className="mt-5 space-y-4 text-sm leading-6 text-slate-700">
          <li>
            <span className="font-semibold text-ink-900">1. You paste one request.</span> The text stays in your browser
            session. It is sent to the analyser to be read, and is not stored on the server or logged.
          </li>
          <li>
            <span className="font-semibold text-ink-900">2. Points are extracted with their evidence.</span> Every
            deliverable, feature, constraint, date, dependency and responsibility keeps the exact phrase it came from.
          </li>
          <li>
            <span className="font-semibold text-ink-900">3. Each point is labelled and ranked.</span> Confirmed, Unclear
            or Missing, and for open points, whether it blocks estimating, starting or acceptance.
          </li>
          <li>
            <span className="font-semibold text-ink-900">4. Quotes are checked against the text.</span> A confirmed point
            must quote the request word for word. If the phrase cannot be found, the point is downgraded automatically.
          </li>
          <li>
            <span className="font-semibold text-ink-900">5. You edit, then export.</span> Split or merge points, correct
            labels, revert anything, then print the internal brief or the client-safe one. Every version is kept in your
            history.
          </li>
        </ol>

        <div className="mt-5 rounded-lg bg-amber-50 p-3 text-[13px] leading-6 text-amber-900">
          <p className="font-semibold">What it will not do</p>
          <p>
            It will not decide what &ldquo;modern&rdquo; or &ldquo;fast&rdquo; means, will not invent a budget or a
            deadline, and will not replace the conversation with your client. Anything unresolved stays marked TBC.
          </p>
        </div>
      </div>
    </div>
  );
}

export default function Workspace() {
  const [text, setText] = useState("");
  const [analysis, setAnalysis] = useState(null);
  const [phase, setPhase] = useState("input");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [tab, setTab] = useState("requirements");
  const [filter, setFilter] = useState("all");
  const [activeId, setActiveId] = useState(null);
  const [copied, setCopied] = useState(null);
  const [showAbout, setShowAbout] = useState(false);
  const [asked, setAsked] = useState({});
  const [checked, setChecked] = useState({});
  const [scrollTarget, setScrollTarget] = useState(null);
  const [showLog, setShowLog] = useState(false);
  const [variant, setVariant] = useState("internal");
  const [history, setHistory] = useState([]);
  const [showHistory, setShowHistory] = useState(false);
  const resultRef = useRef(null);
  const textareaRef = useRef(null);
  const saveTimer = useRef(null);
  const skipSave = useRef(false);
  const initialTab = useRef(
    typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("tab")
  );

  useEffect(() => {
    setHistory(loadHistory());

    const demo = new URLSearchParams(window.location.search).get("demo");
    if (demo) {
      const sample = SAMPLE_REQUESTS.find((item) => item.id === demo);
      if (sample) {
        setText(sample.text);
        analyse(sample.text);
        return;
      }
    }
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (saved?.analysis) {
        setAnalysis(saved.analysis);
        setText(saved.text || saved.analysis.source.text);
        setPhase("result");
        setAsked(saved.asked || {});
        setChecked(saved.checked || {});
        if (saved.variant === "client" || saved.variant === "internal") setVariant(saved.variant);
      }
    } catch {
      /* ignore a corrupt local session */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!analysis) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ analysis, text, asked, checked, variant }));
    } catch {
      /* storage may be full or blocked; the app still works */
    }
  }, [analysis, text, asked, checked, variant]);

  // Keep the open brief current in history, so corrections are never lost
  // when the user switches to an older brief.
  useEffect(() => {
    if (!analysis) return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => setHistory(saveBrief(analysis)), 800);
    return () => clearTimeout(saveTimer.current);
  }, [analysis]);

  useEffect(() => {
    if (!scrollTarget) return;
    const node = document.getElementById(`card-${scrollTarget}`);
    if (node) node.scrollIntoView({ behavior: "smooth", block: "center" });
    setScrollTarget(null);
  }, [scrollTarget]);

  const stats = useMemo(() => (analysis ? computeStats(analysis) : null), [analysis]);
  const checklist = useMemo(() => (analysis ? deriveChecklist(analysis.requirements) : []), [analysis]);

  const analyse = useCallback(
    async (rawText) => {
      const value = (rawText ?? text).trim();
      if (value.length < MIN_CHARS) {
        setError(`Paste a little more of the request — at least ${MIN_CHARS} characters.`);
        return;
      }
      setLoading(true);
      setError(null);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 90_000);
      try {
        const response = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: value }),
          signal: controller.signal,
        });
        const payload = await response.json().catch(() => ({ ok: false, error: "The server returned an unreadable reply." }));
        if (!response.ok || !payload.ok) throw new Error(payload.error || "The analysis failed.");
        setAnalysis(payload.analysis);
        setHistory(saveBrief(payload.analysis));
        setText(value);
        setPhase("result");
        setTab(TAB_IDS.includes(initialTab.current) ? initialTab.current : "requirements");
        setFilter("all");
        setActiveId(null);
        setAsked({});
        setChecked({});
        setShowLog(false);
        requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "smooth" }));
      } catch (caught) {
        if (caught?.name === "AbortError") {
          setError("The analysis took too long to come back. Try again, or shorten the request.");
        } else if (caught instanceof TypeError) {
          setError("Could not reach the analyser. Check your connection and try again.");
        } else {
          setError(caught.message || "Something went wrong. Try again.");
        }
      } finally {
        clearTimeout(timer);
        setLoading(false);
      }
    },
    [text]
  );

  const openVersion = useCallback(
    (entryId, versionIndex) => {
      const entry = history.find((item) => item.id === entryId);
      if (!entry) return;

      // Works with both history shapes: entries with a versions array, and
      // older entries that carry a single analysis.
      const versions = entry.versions?.length
        ? entry.versions
        : entry.analysis
          ? [{ at: entry.at, analysis: entry.analysis }]
          : [];
      const version = versions[versionIndex] || versions[0];
      const next = version?.analysis;
      if (!next) return;

      // flush the outgoing brief, but only if there is one
      if (analysis) {
        setHistory(saveBrief(analysis));
        skipSave.current = true;
      }

      setAnalysis(next);
      setText(next.source.text);
      setPhase("result");
      setTab("requirements");
      setFilter("all");
      setActiveId(null);
      setAsked({});
      setChecked({});
      setShowLog(false);
      setShowHistory(false);
    },
    [analysis, history]
  );

  const patchAnalysis = useCallback((updater) => {
    setAnalysis((current) => (current ? { ...current, ...updater(current) } : current));
  }, []);

  const updateRequirement = useCallback((id, patch) => {
    setAnalysis((current) => {
      if (!current) return current;
      const before = current.requirements.find((r) => r.id === id);
      if (!before) return current;
      const requirements = current.requirements.map((r) => (r.id === id ? { ...r, ...patch } : r));
      return logChange(
        { ...current, requirements },
        { type: "text" in patch ? "text" : "label", requirementId: id, before: [before], after: [id] }
      );
    });
  }, []);

  const deleteRequirement = useCallback((id) => {
    setAnalysis((current) => {
      if (!current) return current;
      const before = current.requirements.find((r) => r.id === id);
      if (!before) return current;
      return logChange(
        { ...current, requirements: current.requirements.filter((r) => r.id !== id) },
        { type: "delete", requirementId: id, before: [before], after: [id] }
      );
    });
    setActiveId((current) => (current === id ? null : current));
  }, []);

  const addRequirement = useCallback(() => {
    const id = `req-u${Date.now().toString(36)}`;
    const point = {
      id,
      type: "deliverable",
      text: "New point — describe it in your own words",
      status: "unclear",
      evidence: null,
      evidenceRange: null,
      evidenceRanges: [],
      sentenceRange: null,
      evidenceVerified: false,
      vagueTerms: [],
      severity: "estimate",
      impact: "The build cannot be priced until this is answered.",
      note: "Added by you, not read from the request.",
      origin: "user",
    };
    setAnalysis((current) => {
      if (!current) return current;
      return logChange(
        { ...current, requirements: [...current.requirements, point] },
        { type: "add", requirementId: id, before: [], after: [id] }
      );
    });
    setFilter("all");
    setTab("requirements");
    setActiveId(id);
    setScrollTarget(id);
  }, []);

  const addRequirementFromClause = useCallback((clause) => {
    const id = `req-u${Date.now().toString(36)}`;
    const range = { start: clause.start, end: clause.end };
    const point = {
      id,
      type: "deliverable",
      text: clause.text,
      status: "unclear",
      evidence: clause.text,
      evidenceRange: range,
      evidenceRanges: [range],
      sentenceRange: range,
      evidenceVerified: true,
      vagueTerms: [],
      severity: "estimate",
      impact: "The build cannot be priced until this is answered.",
      note: "Added by you from a sentence the tool did not use.",
      origin: "user",
    };
    setAnalysis((current) => {
      if (!current) return current;
      return logChange(
        { ...current, requirements: [...current.requirements, point] },
        { type: "add", requirementId: id, before: [], after: [id] }
      );
    });
    setActiveId(id);
    setScrollTarget(id);
  }, []);

  const handleSplit = useCallback((id) => {
    setAnalysis((current) => (current ? splitRequirement(current, id) : current));
  }, []);

  const handleMerge = useCallback((id) => {
    setAnalysis((current) => (current ? mergeWithNext(current, id) : current));
  }, []);

  const handleRevert = useCallback((logId) => {
    setAnalysis((current) => (current ? revertChange(current, logId) : current));
  }, []);

  const addQuestion = useCallback(
    (questionText = "", reason = null, priority = 2) => {
      patchAnalysis((current) => ({
        questions: [
          ...current.questions,
          {
            id: `q-u${Date.now().toString(36)}`,
            text: questionText || "New question for the client",
            priority,
            severity: "estimate",
            reason,
          },
        ],
      }));
      setTab("questions");
    },
    [patchAnalysis]
  );

  const askAbout = useCallback(
    (requirement) => {
      addQuestion(
        `You mentioned "${requirement.evidence || requirement.text}" — can you confirm the exact detail so it can be treated as a fixed requirement?`,
        "Added from a point you flagged.",
        1
      );
    },
    [addQuestion]
  );

  const updateQuestion = useCallback(
    (id, patch) => {
      patchAnalysis((current) => ({
        questions: current.questions.map((q) => (q.id === id ? { ...q, ...patch } : q)),
      }));
    },
    [patchAnalysis]
  );

  const deleteQuestion = useCallback(
    (id) => {
      patchAnalysis((current) => ({ questions: current.questions.filter((q) => q.id !== id) }));
    },
    [patchAnalysis]
  );

  const selectRequirement = useCallback((id, options = {}) => {
    setActiveId(id);
    setTab("requirements");
    if (options.scrollSource) {
      const mark = document.querySelector(`[data-req="${id}"]`);
      if (mark) mark.scrollIntoView({ behavior: "smooth", block: "center" });
    } else {
      setScrollTarget(id);
    }
  }, []);

  const copyText = useCallback(async (value, key) => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const node = document.createElement("textarea");
      node.value = value;
      node.style.position = "fixed";
      node.style.opacity = "0";
      document.body.appendChild(node);
      node.select();
      document.execCommand("copy");
      node.remove();
    }
    setCopied(key);
    setTimeout(() => setCopied(null), 2000);
  }, []);

  const markdownFor = useCallback(
    (which) => (which === "client" ? buildClientBriefMarkdown(analysis) : buildBriefMarkdown(analysis)),
    [analysis]
  );

  const downloadMarkdown = useCallback(() => {
    if (!analysis) return;
    const blob = new Blob([markdownFor(variant)], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    const base = (analysis.project.title || "project-brief").toLowerCase().replace(/[^a-z0-9]+/g, "-");
    anchor.href = url;
    anchor.download = `${base}-${variant}.md`;
    anchor.click();
    URL.revokeObjectURL(url);
  }, [analysis, markdownFor, variant]);

  const printVariant = useCallback((which) => {
    setVariant(which);
    setTimeout(() => window.print(), 80);
  }, []);

  const reset = useCallback(() => {
    setPhase("input");
    setAnalysis(null);
    setActiveId(null);
    setError(null);
    setAsked({});
    setChecked({});
    setShowLog(false);
    setShowHistory(false);
    setVariant("internal");
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
    setTimeout(() => textareaRef.current?.focus(), 50);
  }, []);

  const tabs = analysis
    ? [
        { id: "requirements", label: "Requirements", count: analysis.requirements.length },
        { id: "questions", label: "Questions", count: analysis.questions.length },
        { id: "checklist", label: "Checklist", count: checklist.length },
        { id: "brief", label: "Brief" },
      ]
    : [];

  const corrections = analysis?.log || [];

  return (
    <div className="min-h-screen">
      <header className="screen-only sticky top-0 z-30 border-b border-slate-200 bg-paper/85 backdrop-blur">
        <div className="mx-auto flex max-w-[1500px] items-center gap-3 px-4 py-3">
          <button type="button" onClick={reset} className="min-w-0 shrink rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500" aria-label="BriefReady home">
            <Logo />
          </button>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <EnginePill meta={analysis?.meta} />
            {corrections.length > 0 && (
              <button
                type="button"
                onClick={() => setShowLog((v) => !v)}
                aria-expanded={showLog}
                className={cn(
                  "rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ring-inset transition-colors",
                  showLog ? "bg-ink-950 text-white ring-ink-950" : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50"
                )}
              >
                {corrections.length} correction{corrections.length === 1 ? "" : "s"}
              </button>
            )}
            {history.length > 0 && (
              <button
                type="button"
                onClick={() => setShowHistory((v) => !v)}
                aria-expanded={showHistory}
                className={cn(
                  "rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ring-inset transition-colors",
                  showHistory ? "bg-ink-950 text-white ring-ink-950" : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50"
                )}
              >
                {history.length} brief{history.length === 1 ? "" : "s"}
              </button>
            )}
            <Button variant="ghost" size="sm" className="whitespace-nowrap" onClick={() => setShowAbout(true)}>
              How it works
            </Button>
          </div>
        </div>
      </header>
      {showHistory && history.length > 0 && (
        <div className="mb-3 rounded-xl border border-slate-200 bg-white p-3 shadow-card">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Recent briefs</p>
          <ul className="space-y-1.5">
            {history.map((entry) => (
              <li key={entry.id} className="border-b border-slate-100 pb-1.5 last:border-0 last:pb-0">
                <div className="flex items-center gap-2 text-[12px]">
                  <button
                    type="button"
                    onClick={() => openVersion(entry.id, 0)}
                    className="min-w-0 flex-1 truncate text-left font-medium text-ink-900 hover:text-indigo-600"
                  >
                    {entry.title}
                  </button>
                  <span className="shrink-0 text-[11px] text-slate-400">
                    {new Date(entry.at).toLocaleString("en-IN", {
                      day: "2-digit",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                  {entry.versions?.length > 1 && (
                    <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                      {entry.versions.length} versions
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setHistory(removeBrief(entry.id))}
                    className="shrink-0 text-[11px] text-slate-400 hover:text-rose-600"
                    aria-label={`Delete ${entry.title}`}
                  >
                    delete
                  </button>
                </div>

                {entry.versions?.length > 1 && (
                  <ul className="mt-1 space-y-0.5 pl-3">
                    {entry.versions.map((version, index) => (
                      <li key={version.at}>
                        <button
                          type="button"
                          onClick={() => openVersion(entry.id, index)}
                          className="text-[11px] text-slate-500 hover:text-indigo-600"
                        >
                          {index === 0 ? "current" : "earlier"} ·{" "}
                          {new Date(version.at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })} ·{" "}
                          {version.analysis.stats.confirmed}c / {version.analysis.stats.unclear}u
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {phase === "input" && (
        <main className="screen-only mx-auto max-w-3xl px-4 pb-20 pt-10 sm:pt-16">
          <h1 className="mt-5 font-serif text-4xl leading-[1.1] tracking-tight text-ink-950 sm:text-5xl">
            Turn a vague client message into a brief you can defend.
          </h1>
          <p className="mt-4 max-w-xl text-[15px] leading-7 text-slate-600">
            Paste the request exactly as the client sent it. BriefReady separates what they actually said from what is
            vague or missing, quotes the original wording behind every point, and hands you the questions to ask before
            you quote a price.
          </p>

          <Card className="mt-8 overflow-hidden">
            <label htmlFor="request" className="sr-only">
              Client project request
            </label>
            <textarea
              id="request"
              ref={textareaRef}
              value={text}
              onChange={(event) => setText(event.target.value.slice(0, MAX_CHARS))}
              onKeyDown={(event) => {
                if ((event.metaKey || event.ctrlKey) && event.key === "Enter") analyse();
              }}
              placeholder={`e.g. Hi, we need a website for our bakery, quickly. Something modern and clean with our menu and a contact form. We'll send photos later. Budget is around 15k.`}
              className="thin-scroll min-h-[220px] w-full resize-y border-0 bg-white px-5 py-4 font-mono text-[13px] leading-6 text-slate-800 outline-none placeholder:text-slate-400 focus:ring-0"
            />
            <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 bg-slate-50/70 px-4 py-3">
              <span className={cn("text-[11px]", text.length > MAX_CHARS - 400 ? "text-amber-700" : "text-slate-500")}>
                {text.trim().length} characters
              </span>
              <span className="text-[11px] text-slate-400">· ⌘/Ctrl + Enter</span>
              <div className="ml-auto flex items-center gap-2">
                <Button variant="ghost" size="sm" onClick={() => setText("")} disabled={!text}>
                  Clear
                </Button>
                <Button size="md" onClick={() => analyse()} disabled={loading || text.trim().length < MIN_CHARS}>
                  {loading ? "Reading the request…" : "Analyse request"}
                </Button>
              </div>
            </div>
          </Card>

          {error && (
            <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 ring-1 ring-inset ring-rose-200">
              {error}
            </p>
          )}

          <div className="mt-6">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Or try a sample</p>
            <div className="flex flex-wrap gap-2">
              {SAMPLE_REQUESTS.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => {
                    setText(sample.text);
                    setError(null);
                    textareaRef.current?.focus();
                  }}
                  className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-indigo-300 hover:text-indigo-700"
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </div>

          {history.length > 0 && (
            <div className="mt-8">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Recent briefs</p>
              <ul className="space-y-1.5">
                {history.slice(0, 5).map((entry) => (
                  <li key={entry.id} className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
                    <button
                      type="button"
                      onClick={() => openVersion(entry.id, 0)}
                      className="min-w-0 flex-1 truncate text-left text-[13px] font-medium text-ink-900 hover:text-indigo-600"
                    >
                      {entry.title}
                    </button>
                    <span className="shrink-0 text-[11px] text-slate-400">
                      {new Date(entry.at).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}
                    </span>
                    {entry.versions?.length > 1 && (
                      <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                        {entry.versions.length} versions
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <dl className="mt-10 grid gap-4 sm:grid-cols-3">
            {[
              ["Evidence first", "Every point keeps the client's own phrase. If a quote cannot be found, the point is not confirmed."],
              ["TBC stays TBC", "No invented budget, deadline or feature list. Unsettled decisions are named, not filled in."],
              ["Two documents", "Keep the internal brief with its evidence, and send the client a clean scope."],
            ].map(([title, body]) => (
              <div key={title} className="rounded-xl border border-slate-200 bg-white p-4">
                <dt className="text-[13px] font-semibold text-ink-900">{title}</dt>
                <dd className="mt-1 text-[12px] leading-5 text-slate-600">{body}</dd>
              </div>
            ))}
          </dl>

          <p className="mt-8 text-[11px] leading-5 text-slate-500">
            Your request text is analysed on the server for this one call and is not stored or logged. Drafts and history
            are saved in this browser only. Do not paste information you are not authorised to share.
          </p>
        </main>
      )}

      {phase === "result" && analysis && (
        <main ref={resultRef} className="screen-only mx-auto max-w-[1500px] scroll-mt-20 px-4 pb-16 pt-4">
          <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start">
            <div className="w-full min-w-0 sm:flex-1">
              <label htmlFor="project-title" className="sr-only">
                Project title
              </label>
              <input
                id="project-title"
                value={analysis.project.title || ""}
                placeholder="Project title — to be confirmed"
                onChange={(event) =>
                  patchAnalysis(() => ({
                    project: { ...analysis.project, title: event.target.value, titleStatus: event.target.value ? "confirmed" : "missing" },
                  }))
                }
                className="w-full max-w-xl rounded-md border border-transparent bg-transparent px-1 py-0.5 font-serif text-2xl tracking-tight text-ink-950 outline-none hover:border-slate-200 focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100"
              />
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <StatChip status="confirmed" value={stats.confirmed} label="confirmed" />
                <StatChip status="unclear" value={stats.unclear} label="unclear" />
                <StatChip status="missing" value={stats.missing} label="open decisions" />
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-[11px] text-slate-600 ring-1 ring-inset ring-slate-200">
                  <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true">
                    <path
                      fillRule="evenodd"
                      d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z"
                      clipRule="evenodd"
                    />
                  </svg>
                  {stats.evidenceVerified}/{stats.evidenceChecked} quotes verified
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:justify-end">
              <Button variant="secondary" size="sm" onClick={reset}>
                New request
              </Button>
              <Button variant="secondary" size="sm" onClick={downloadMarkdown}>
                .md
              </Button>
              <Button variant="secondary" size="sm" onClick={() => copyText(markdownFor(variant), "brief")}>
                {copied === "brief" ? "Copied" : `Copy ${variant}`}
              </Button>
              <Button variant="primary" size="sm" onClick={() => printVariant(variant)}>
                Print {variant}
              </Button>
            </div>
          </div>

          {analysis.meta.warnings.length > 0 && (
            <div className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-[12px] leading-5 text-amber-900 ring-1 ring-inset ring-amber-200">
              {analysis.meta.warnings.map((warning, index) => (
                <p key={index}>{warning}</p>
              ))}
            </div>
          )}

          {showLog && corrections.length > 0 && (
            <div className="mb-3 rounded-xl border border-slate-200 bg-white p-3 shadow-card">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Corrections made to the tool&apos;s reading
              </p>
              <ul className="space-y-1.5">
                {corrections.map((entry) => (
                  <li key={entry.id} className="flex items-center gap-2 text-[12px] text-slate-600">
                    <span className="font-medium text-ink-900">{CORRECTION_LABEL[entry.type] || entry.type}</span>
                    <span className="font-mono text-[11px] text-slate-400">{entry.requirementId}</span>
                    <button
                      type="button"
                      onClick={() => handleRevert(entry.id)}
                      className="ml-auto text-[11px] font-medium text-indigo-600 hover:underline"
                    >
                      revert
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {analysis.coverage?.unread?.length > 0 && (
            <div className="mb-3 rounded-xl border border-slate-200 bg-white p-3">
              <p className="text-[12px] font-semibold text-ink-900">
                {analysis.coverage.unread.length} of {analysis.coverage.total} sentences produced no point
              </p>
              <ul className="mt-1.5 space-y-1">
                {analysis.coverage.unread.map((clause) => (
                  <li key={clause.start} className="flex items-start gap-2 text-[12px] text-slate-600">
                    <span className="min-w-0 flex-1 font-mono text-[11px] leading-5">“{clause.text}”</span>
                    <button
                      type="button"
                      onClick={() => addRequirementFromClause(clause)}
                      className="shrink-0 text-[11px] font-medium text-indigo-600 hover:underline"
                    >
                      + add as point
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-12">
            <aside className="screen-only thin-scroll overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card lg:col-span-5 lg:sticky lg:top-[72px] lg:max-h-[calc(100vh-88px)] xl:col-span-4">
              <SourcePane
                text={analysis.source.text}
                requirements={analysis.requirements}
                activeId={activeId}
                onSelect={(id) => selectRequirement(id)}
              />
            </aside>

            <section className="lg:col-span-7 xl:col-span-8">
              <Tabs tabs={tabs} active={tab} onChange={setTab} />

              <div className="mt-4" aria-live="polite">
                {tab === "requirements" && (
                  <RequirementList
                    requirements={analysis.requirements}
                    activeId={activeId}
                    filter={filter}
                    onFilter={setFilter}
                    onSelect={selectRequirement}
                    onChange={updateRequirement}
                    onDelete={deleteRequirement}
                    onAsk={askAbout}
                    onAdd={addRequirement}
                    onSplit={handleSplit}
                    onMerge={handleMerge}
                  />
                )}

                {tab === "questions" && (
                  <QuestionsPanel
                    questions={analysis.questions}
                    asked={asked}
                    onToggleAsked={(id) => setAsked((current) => ({ ...current, [id]: !current[id] }))}
                    onChange={updateQuestion}
                    onDelete={deleteQuestion}
                    onAdd={() => addQuestion()}
                    onCopy={() => copyText(buildQuestionsText(analysis), "questions")}
                    copied={copied}
                  />
                )}

                {tab === "checklist" && (
                  <ChecklistPanel
                    rows={checklist}
                    checked={checked}
                    onToggle={(id) => setChecked((current) => ({ ...current, [id]: !current[id] }))}
                    onSelect={(id) => selectRequirement(id)}
                  />
                )}

                {tab === "brief" && (
                  <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card">
                    <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50/70 px-4 py-2.5">
                      <div className="flex rounded-lg bg-slate-100 p-0.5 text-[11px]">
                        {[
                          ["internal", "Internal"],
                          ["client", "Client-safe"],
                        ].map(([value, label]) => (
                          <button
                            key={value}
                            type="button"
                            onClick={() => setVariant(value)}
                            aria-pressed={variant === value}
                            className={cn(
                              "rounded-md px-2.5 py-1 font-medium transition-colors",
                              variant === value ? "bg-white text-ink-900 shadow-sm" : "text-slate-600 hover:text-ink-900"
                            )}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      <p className="text-[11px] text-slate-500">
                        {variant === "internal"
                          ? "Evidence, reasoning and corrections. Not for sending."
                          : "Confirmed scope, TBC fields and questions. Safe to send."}
                      </p>
                      <div className="ml-auto flex gap-2">
                        <Button variant="secondary" size="sm" onClick={() => copyText(markdownFor(variant), "brief")}>
                          {copied === "brief" ? "Copied" : "Copy"}
                        </Button>
                        <Button variant="secondary" size="sm" onClick={() => printVariant("internal")}>
                          Print internal
                        </Button>
                        <Button variant="primary" size="sm" onClick={() => printVariant("client")}>
                          Print client
                        </Button>
                      </div>
                    </div>
                    <div className="bg-white">
                      <BriefDocument analysis={analysis} checklist={checklist} checked={checked} variant={variant} />
                    </div>
                  </div>
                )}
              </div>
            </section>
          </div>
        </main>
      )}

      <footer className="screen-only mx-auto max-w-[1500px] px-4 pb-10 text-[11px] leading-5 text-slate-500">
        <p>
          BriefReady is a scoping aid, not a contract, a quote or a substitute for professional judgement. Every point
          marked TBC still needs the client&apos;s answer.
        </p>
      </footer>

      {showAbout && <AboutDialog onClose={() => setShowAbout(false)} />}

      {analysis && (
        <div className="print-only hidden">
          <BriefDocument analysis={analysis} checklist={checklist} checked={checked} variant={variant} />
        </div>
      )}
    </div>
  );
}
