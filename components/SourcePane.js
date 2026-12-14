"use client";

import { useMemo, useState } from "react";
import { cn, STATUS_STYLE } from "./ui.js";

/**
 * The client's message, untouched, with each extracted point's supporting phrase
 * highlighted in place. Clicking a highlight selects that requirement.
 */
export default function SourcePane({ text, requirements, activeId, onSelect, highlight = true }) {
  const [hovered, setHovered] = useState(null);

  const segments = useMemo(() => {
    if (!highlight) return [{ type: "text", value: text }];
    const ranges = requirements
                    .filter((r) => r.status !== "missing")
                    .flatMap((r) => {
                      const list = r.evidenceRanges?.length ? r.evidenceRanges : r.evidenceRange ? [r.evidenceRange] : [];
                      return list.map((range) => ({ ...range, id: r.id, status: r.status, label: r.text }));
                    })
                    .sort((a, b) => a.start - b.start || b.end - a.end);

    const clean = [];
    let lastEnd = -1;
    for (const range of ranges) {
      if (range.start < lastEnd) continue;
      clean.push(range);
      lastEnd = range.end;
    }

    const out = [];
    let cursor = 0;
    for (const range of clean) {
      if (range.start > cursor) out.push({ type: "text", value: text.slice(cursor, range.start) });
      out.push({ type: "mark", value: text.slice(range.start, range.end), range });
      cursor = range.end;
    }
    if (cursor < text.length) out.push({ type: "text", value: text.slice(cursor) });
    return out;
  }, [text, requirements, highlight]);

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-ink-900">Client request</h2>
          <p className="text-xs text-slate-500">
            {text.trim().split(/\s+/).filter(Boolean).length} words · highlighted text is the evidence
          </p>
        </div>
        <span className="rounded-md bg-slate-100 px-2 py-1 font-mono text-[11px] text-slate-600">read-only</span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <p className="whitespace-pre-wrap break-words font-mono text-[13px] leading-7 text-slate-700">
          {segments.map((segment, index) => {
            if (segment.type === "text") return <span key={index}>{segment.value}</span>;
            const { range } = segment;
            const style = STATUS_STYLE[range.status] || STATUS_STYLE.unclear;
            const isActive = activeId === range.id;
            return (
              <mark
                key={index}
                data-req={range.id}
                tabIndex={0}
                role="button"
                aria-label={`Evidence for ${range.label}`}
                onClick={() => onSelect(range.id)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onSelect(range.id);
                  }
                }}
                onMouseEnter={() => setHovered(range.id)}
                onMouseLeave={() => setHovered(null)}
                className={cn(
                  "cursor-pointer rounded px-0.5 text-slate-900 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500",
                  isActive ? style.markSelected : style.mark,
                  hovered === range.id && !isActive && "ring-1 ring-slate-400"
                )}
              >
                {segment.value}
              </mark>
            );
          })}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-slate-200 px-4 py-3 text-[11px] text-slate-500">
        {["confirmed", "unclear"].map((status) => (
          <span key={status} className="inline-flex items-center gap-1.5">
            <span className={cn("h-2.5 w-2.5 rounded-sm", STATUS_STYLE[status].mark)} aria-hidden="true" />
            {STATUS_STYLE[status].label.toLowerCase()} evidence
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-slate-200" aria-hidden="true" />
          not cited
        </span>
      </div>
    </div>
  );
}
