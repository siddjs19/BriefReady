"use client";

import { useEffect, useRef } from "react";
import { cn, STATUS_STYLE, StatusBadge } from "./ui.js";
import { canSplit, canMerge } from "@/lib/edits.js";
import { SEVERITY_LABEL } from "@/lib/analyzer/severity.js";

const TYPE_LABEL = {
  deliverable: "Deliverable",
  feature: "Feature",
  constraint: "Constraint",
  date: "Date",
  dependency: "Dependency",
  responsibility: "Responsibility",
  decision: "Open decision",
};

const TYPE_ORDER = ["deliverable", "feature", "constraint", "date", "dependency", "responsibility", "decision"];

function AutoTextarea({ value, onChange, className, label }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  return (
    <textarea
      ref={ref}
      aria-label={label}
      value={value}
      rows={1}
      onChange={(event) => onChange(event.target.value)}
      className={cn(
        "w-full resize-none rounded-md border border-transparent bg-transparent px-1 py-0.5 text-[15px] font-medium leading-6 text-ink-900 outline-none transition-colors hover:border-slate-200 focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100",
        className
      )}
    />
  );
}

function RequirementCard({ requirement, active, onSelect, onChange, onDelete, onAsk, onSplit, onMerge, nextRequirement }) {
  const style = STATUS_STYLE[requirement.status];
  const splittable = Boolean(onSplit) && canSplit(requirement);
  const mergeable =
    Boolean(onMerge) && Boolean(nextRequirement) && canMerge({ requirements: [requirement, nextRequirement] }, requirement.id);

  return (
    <article
      id={`card-${requirement.id}`}
      onClick={() => onSelect(requirement.id)}
      className={cn(
        "relative overflow-hidden rounded-xl border bg-white p-4 pl-5 transition-shadow",
        active ? "border-indigo-300 shadow-card ring-1 ring-indigo-200" : "border-slate-200 hover:border-slate-300"
      )}
    >
      <span className={cn("absolute inset-y-0 left-0 w-1.5", style.bar)} aria-hidden="true" />

      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-600">
          {TYPE_LABEL[requirement.type] || requirement.type}
        </span>
        <StatusBadge status={requirement.status} />
        {requirement.status !== "confirmed" && requirement.severity && (
          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600">
            {SEVERITY_LABEL[requirement.severity]}
          </span>
        )}
        {requirement.evidence && (
          <span
            className={cn(
              "inline-flex items-center gap-1 text-[11px] font-medium",
              requirement.evidenceVerified ? "text-emerald-700" : "text-amber-700"
            )}
            title={
              requirement.evidenceVerified
                ? "The quoted phrase appears word for word in the request"
                : "The phrase was matched approximately, not word for word"
            }
          >
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5" aria-hidden="true">
              {requirement.evidenceVerified ? (
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z"
                  clipRule="evenodd"
                />
              ) : (
                <path
                  fillRule="evenodd"
                  d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 6a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 6zm0 9a1 1 0 100-2 1 1 0 000 2z"
                  clipRule="evenodd"
                />
              )}
            </svg>
            {requirement.evidenceVerified ? "quote verified" : "approximate match"}
          </span>
        )}
        <div className="ml-auto flex items-center gap-1">
          <label className="sr-only" htmlFor={`status-${requirement.id}`}>
            Status for this point
          </label>
          <select
            id={`status-${requirement.id}`}
            value={requirement.status}
            onClick={(event) => event.stopPropagation()}
            onChange={(event) => onChange({ status: event.target.value })}
            className="rounded-md border border-slate-200 bg-white px-1.5 py-1 text-[11px] font-medium text-slate-700 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
          >
            <option value="confirmed">Confirmed</option>
            <option value="unclear">Unclear</option>
            <option value="missing">Missing</option>
          </select>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onDelete();
            }}
            className="rounded-md p-1 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
            aria-label={`Delete "${requirement.text}"`}
          >
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4" aria-hidden="true">
              <path
                fillRule="evenodd"
                d="M8.75 1A2.75 2.75 0 006 3.75v.443c-.795.077-1.584.176-2.365.298a.75.75 0 10.23 1.482l.149-.022.841 10.518A2.75 2.75 0 007.596 19h4.807a2.75 2.75 0 002.742-2.53l.841-10.52.149.023a.75.75 0 00.23-1.482A41.03 41.03 0 0014 4.193V3.75A2.75 2.75 0 0011.25 1h-2.5zM10 4c.84 0 1.673.025 2.5.075V3.75c0-.69-.56-1.25-1.25-1.25h-2.5c-.69 0-1.25.56-1.25 1.25v.325C8.327 4.025 9.16 4 10 4zM8.58 7.72a.75.75 0 00-1.5.06l.3 7.5a.75.75 0 101.5-.06l-.3-7.5zm4.34.06a.75.75 0 10-1.5-.06l-.3 7.5a.75.75 0 101.5.06l.3-7.5z"
                clipRule="evenodd"
              />
            </svg>
          </button>
        </div>
      </div>

      <AutoTextarea
        value={requirement.text}
        label={`Requirement text for ${requirement.id}`}
        onChange={(text) => onChange({ text })}
      />

      {requirement.evidence && (
        <blockquote className="mt-2 rounded-lg border-l-2 border-slate-300 bg-slate-50 px-3 py-2">
          <p className="font-mono text-[12px] leading-5 text-slate-600">“{requirement.evidence}”</p>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onSelect(requirement.id, { scrollSource: true });
            }}
            className="mt-1 text-[11px] font-medium text-indigo-600 hover:underline"
          >
            show in request
          </button>
        </blockquote>
      )}

      {requirement.vagueTerms?.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-slate-500">Vague wording:</span>
          {requirement.vagueTerms.map((term) => (
            <span
              key={term}
              className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[11px] text-amber-900"
            >
              {term}
            </span>
          ))}
        </div>
      )}

      {requirement.note && <p className="mt-2 text-[12px] leading-5 text-slate-500">{requirement.note}</p>}
      {requirement.impact && (
        <p className="mt-1 text-[11px] leading-5 text-slate-500 italic">{requirement.impact}</p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2">
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onAsk(requirement);
          }}
          className="text-[11px] font-medium text-slate-500 hover:text-indigo-600"
        >
          + add to questions
        </button>
        {splittable && (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onSplit(requirement.id);
            }}
            className="text-[11px] font-medium text-slate-500 hover:text-indigo-600"
          >
            split
          </button>
        )}
        {mergeable && (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onMerge(requirement.id);
            }}
            className="text-[11px] font-medium text-slate-500 hover:text-indigo-600"
          >
            merge with next
          </button>
        )}
        {requirement.origin === "user" && (
          <span className="text-[10px] uppercase tracking-wide text-slate-400">added by you</span>
        )}
      </div>
    </article>
  );
}

export default function RequirementList({
  requirements,
  activeId,
  filter,
  onFilter,
  onSelect,
  onChange,
  onDelete,
  onAsk,
  onAdd,
  onSplit,
  onMerge,
}) {
  const counts = {
    all: requirements.length,
    confirmed: requirements.filter((r) => r.status === "confirmed").length,
    unclear: requirements.filter((r) => r.status === "unclear").length,
    missing: requirements.filter((r) => r.status === "missing").length,
  };

  const nextById = new Map();
  requirements.forEach((r, i) => nextById.set(r.id, requirements[i + 1] || null));

  const visible = filter === "all" ? requirements : requirements.filter((r) => r.status === filter);
  const grouped = TYPE_ORDER.map((type) => ({
    type,
    items: visible.filter((r) => r.type === type),
  })).filter((group) => group.items.length);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {["all", "confirmed", "unclear", "missing"].map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => onFilter(key)}
            className={cn(
              "rounded-full px-3 py-1 text-xs font-medium capitalize transition-colors",
              filter === key
                ? "bg-ink-950 text-white"
                : "bg-white text-slate-600 ring-1 ring-inset ring-slate-200 hover:bg-slate-50"
            )}
          >
            {key === "all" ? "All points" : key} <span className="opacity-60">{counts[key]}</span>
          </button>
        ))}
        <button
          type="button"
          onClick={onAdd}
          className="ml-auto rounded-full px-3 py-1 text-xs font-medium text-indigo-700 ring-1 ring-inset ring-indigo-200 hover:bg-indigo-50"
        >
          + Add point
        </button>
      </div>

      {grouped.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center">
          <p className="text-sm font-medium text-ink-900">
            {requirements.length === 0 ? "No points were read from this request." : "Nothing in this filter."}
          </p>
          <p className="mx-auto mt-1 max-w-sm text-[12px] leading-5 text-slate-500">
            {requirements.length === 0
              ? "Check that you pasted the client's message itself rather than a placeholder, or add a point by hand."
              : "Switch back to \"All points\" to see the rest."}
          </p>
        </div>
      )}

      <div className="space-y-6">
        {grouped.map((group) => (
          <section key={group.type}>
            <h3 className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {TYPE_LABEL[group.type]}
              <span className="font-normal normal-case tracking-normal text-slate-400">{group.items.length}</span>
            </h3>
            <div className="space-y-2.5">
              {group.items.map((requirement) => (
                <RequirementCard
                  key={requirement.id}
                  requirement={requirement}
                  active={activeId === requirement.id}
                  nextRequirement={filter === "all" ? nextById.get(requirement.id) : null}
                  onSelect={onSelect}
                  onChange={(patch) => onChange(requirement.id, patch)}
                  onDelete={() => onDelete(requirement.id)}
                  onAsk={onAsk}
                  onSplit={onSplit}
                  onMerge={onMerge}
                />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
