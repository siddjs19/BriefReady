"use client";

import clsx from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export const STATUS_STYLE = {
  confirmed: {
    label: "Confirmed",
    badge: "bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-600/25",
    dot: "bg-emerald-500",
    bar: "bg-emerald-500",
    mark: "bg-emerald-200/60",
    markSelected: "bg-emerald-300 ring-2 ring-emerald-500",
    text: "text-emerald-700",
  },
  unclear: {
    label: "Unclear",
    badge: "bg-amber-50 text-amber-900 ring-1 ring-inset ring-amber-600/25",
    dot: "bg-amber-500",
    bar: "bg-amber-500",
    mark: "bg-amber-200/70",
    markSelected: "bg-amber-300 ring-2 ring-amber-500",
    text: "text-amber-700",
  },
  missing: {
    label: "Missing",
    badge: "bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-500/25",
    dot: "bg-slate-400",
    bar: "bg-slate-300",
    mark: "bg-slate-200",
    markSelected: "bg-slate-300 ring-2 ring-slate-500",
    text: "text-slate-600",
  },
};

export function Button({ variant = "primary", size = "md", className, as: Tag = "button", ...props }) {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50";
  const sizes = {
    sm: "h-8 px-3 text-xs",
    md: "h-10 px-4 text-sm",
    lg: "h-12 px-6 text-sm",
  };
  const variants = {
    primary: "bg-ink-950 text-white hover:bg-ink-800 shadow-sm",
    secondary: "bg-white text-ink-900 ring-1 ring-inset ring-slate-300 hover:bg-slate-50",
    ghost: "text-slate-600 hover:bg-slate-100 hover:text-ink-900",
    subtle: "bg-indigo-50 text-indigo-700 hover:bg-indigo-100",
    danger: "text-rose-600 hover:bg-rose-50",
  };
  return <Tag className={cn(base, sizes[size], variants[variant], className)} {...props} />;
}

export function StatusBadge({ status, className }) {
  const style = STATUS_STYLE[status] || STATUS_STYLE.missing;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold tracking-wide uppercase",
        style.badge,
        className
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", style.dot)} aria-hidden="true" />
      {style.label}
    </span>
  );
}

export function Pill({ children, className }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-700", className)}>
      {children}
    </span>
  );
}

export function Card({ className, children, ...props }) {
  return (
    <div className={cn("rounded-xl border border-slate-200 bg-white shadow-card", className)} {...props}>
      {children}
    </div>
  );
}

export function Tabs({ tabs, active, onChange }) {
  return (
    <div role="tablist" aria-label="Brief sections" className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          role="tab"
          type="button"
          aria-selected={active === tab.id}
          onClick={() => onChange(tab.id)}
          className={cn(
            "flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500",
            active === tab.id ? "bg-ink-950 text-white" : "text-slate-600 hover:bg-slate-100 hover:text-ink-900"
          )}
        >
          {tab.label}
          {typeof tab.count === "number" && (
            <span
              className={cn(
                "rounded px-1.5 py-0.5 text-[11px] font-semibold",
                active === tab.id ? "bg-white/15 text-white" : "bg-slate-200 text-slate-700"
              )}
            >
              {tab.count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
