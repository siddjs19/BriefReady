"use client";

import { useEffect } from "react";

export default function Error({ error, reset }) {
  useEffect(() => {
    console.error("Route error", error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[70vh] max-w-xl flex-col items-start justify-center px-4">
      <h1 className="font-serif text-2xl text-ink-950">This page could not be loaded</h1>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        Nothing was sent to a client and your draft is still in this browser. Try again.
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-4 rounded-lg bg-ink-950 px-4 py-2 text-sm font-medium text-white hover:bg-ink-800"
      >
        Try again
      </button>
    </main>
  );
}
