"use client";

import { Component } from "react";

/**
 * Keeps a rendering fault in one panel from blanking the whole page.
 * The user gets a way back instead of a white screen.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // Kept in the browser console only; nothing is sent anywhere.
    console.error("BriefReady rendering error", error, info?.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-start justify-center px-4">
        <h1 className="font-serif text-2xl text-ink-950">Something in the interface broke</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Your draft is still saved in this browser. Reload to continue, or start a fresh request.
        </p>
        <pre className="mt-3 max-h-32 w-full overflow-auto rounded-lg bg-slate-100 p-3 font-mono text-[11px] text-slate-600">
          {String(this.state.error?.message || this.state.error)}
        </pre>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-lg bg-ink-950 px-4 py-2 text-sm font-medium text-white hover:bg-ink-800"
          >
            Reload
          </button>
          <button
            type="button"
            onClick={() => {
              try {
                localStorage.removeItem("briefready.workspace.v1");
              } catch {
                /* ignore */
              }
              window.location.href = window.location.pathname;
            }}
            className="rounded-lg bg-white px-4 py-2 text-sm font-medium text-ink-900 ring-1 ring-inset ring-slate-300 hover:bg-slate-50"
          >
            Clear draft and start over
          </button>
        </div>
      </div>
    );
  }
}
