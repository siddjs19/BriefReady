"use client";

import { cn } from "./ui.js";

export default function ChecklistPanel({ rows, checked, onToggle, onSelect }) {
  const done = rows.filter((row) => checked[row.id]).length;

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-sm text-slate-600">
          {done} of {rows.length} ticked. Rows marked <span className="font-semibold text-amber-700">TBC</span> come from
          points the request does not settle.
        </p>
      </div>

      {rows.length === 0 && (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
          No deliverables were extracted yet.
        </p>
      )}

      <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {rows.map((row) => (
          <li key={row.id} className="flex items-start gap-3 px-4 py-3">
            <input
              type="checkbox"
              checked={Boolean(checked[row.id])}
              onChange={() => onToggle(row.id)}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              aria-label={`Mark "${row.text}" as done`}
            />
            <div className="min-w-0 flex-1">
              <p
                className={cn(
                  "text-sm leading-6 text-ink-900",
                  checked[row.id] && "text-slate-400 line-through decoration-slate-300"
                )}
              >
                {row.text}
              </p>
              {row.requirementId && (
                <button
                  type="button"
                  onClick={() => onSelect(row.requirementId)}
                  className="text-[11px] text-indigo-600 hover:underline"
                >
                  view source point
                </button>
              )}
            </div>
            {row.status === "tbc" && (
              <span className="shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900">
                TBC
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
