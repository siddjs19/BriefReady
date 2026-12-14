"use client";

import { cn, Button } from "./ui.js";
import { SEVERITY_LABEL } from "@/lib/analyzer/severity.js";

const PRIORITY = {
  1: { label: "Blocking", style: "bg-rose-50 text-rose-700 ring-rose-600/20" },
  2: { label: "Important", style: "bg-amber-50 text-amber-800 ring-amber-600/20" },
  3: { label: "Nice to have", style: "bg-slate-100 text-slate-600 ring-slate-500/20" },
};

const SEVERITIES = ["estimate", "start", "acceptance"];

export default function QuestionsPanel({ questions, asked, onToggleAsked, onChange, onDelete, onAdd, onCopy, copied }) {
  const numberById = new Map(questions.map((q, i) => [q.id, i + 1]));
  const groups = SEVERITIES.map((severity) => ({
    severity,
    items: questions.filter((q) => (q.severity || "estimate") === severity),
  })).filter((group) => group.items.length);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <p className="text-sm text-slate-600">
          {questions.length} question{questions.length === 1 ? "" : "s"} the request does not answer, ordered by what each
          one unblocks.
        </p>
        <div className="ml-auto flex gap-2">
          <Button variant="secondary" size="sm" onClick={onAdd}>
            + Add question
          </Button>
          <Button variant="primary" size="sm" onClick={onCopy} disabled={!questions.length}>
            {copied === "questions" ? "Copied" : "Copy all"}
          </Button>
        </div>
      </div>

      {questions.length === 0 && (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
          No open questions. Every point in the request is stated plainly.
        </p>
      )}

      {groups.map((group) => (
        <section key={group.severity} className="mb-5">
          <h3 className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            {SEVERITY_LABEL[group.severity]}
            <span className="font-normal normal-case tracking-normal text-slate-400">{group.items.length}</span>
          </h3>

          <ol className="space-y-2">
            {group.items.map((question) => {
              const priority = PRIORITY[question.priority] || PRIORITY[2];
              const isAsked = Boolean(asked[question.id]);
              const index = numberById.get(question.id) || 0;
              return (
                <li
                  key={question.id}
                  className={cn(
                    "flex gap-3 rounded-xl border bg-white p-3 transition-colors",
                    isAsked ? "border-slate-200 bg-slate-50/60" : "border-slate-200"
                  )}
                >
                  <input
                    type="checkbox"
                    checked={isAsked}
                    onChange={() => onToggleAsked(question.id)}
                    className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    aria-label={`Mark question ${index} as asked`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start gap-2">
                      <span className="mt-0.5 shrink-0 font-mono text-xs text-slate-400">{index}.</span>
                      <textarea
                        value={question.text}
                        onChange={(event) => onChange(question.id, { text: event.target.value })}
                        rows={2}
                        aria-label={`Question ${index}`}
                        className={cn(
                          "w-full resize-none rounded border border-transparent bg-transparent px-1 py-0.5 text-sm leading-6 text-ink-900 outline-none hover:border-slate-200 focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100",
                          isAsked && "text-slate-500 line-through decoration-slate-300"
                        )}
                      />
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 pl-1">
                      <span
                        className={cn(
                          "rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ring-1 ring-inset",
                          priority.style
                        )}
                      >
                        {priority.label}
                      </span>
                      {question.reason && <span className="text-[11px] text-slate-500">{question.reason}</span>}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDelete(question.id)}
                    className="self-start rounded p-1 text-slate-300 transition-colors hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
                    aria-label={`Delete question ${index}`}
                  >
                    <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4" aria-hidden="true">
                      <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
                    </svg>
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}
