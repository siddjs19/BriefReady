"use client";

const TYPE_ORDER = ["deliverable", "feature", "constraint", "date", "dependency", "responsibility", "decision"];
const TYPE_HEADING = {
  deliverable: "Deliverables",
  feature: "Features",
  constraint: "Constraints",
  date: "Dates",
  dependency: "Dependencies",
  responsibility: "Responsibilities",
  decision: "Open decisions (to be confirmed)",
};

function fmtDate(iso) {
  try {
    return new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  } catch {
    return iso;
  }
}

export default function BriefDocument({ analysis, checklist, checked = {}, variant = "internal" }) {
  const { project, requirements, questions, stats, meta, gaps } = analysis;
  const internal = variant === "internal";
  const log = analysis.log || [];
  const confirmed = requirements.filter((r) => r.status === "confirmed");
  const open = requirements.filter((r) => r.status !== "confirmed");

  return (
    <article className="brief-document mx-auto max-w-[820px] bg-white px-8 py-10 text-[13.5px] leading-6 text-slate-800 sm:px-12 sm:py-14">
      <header className="mb-8 border-b-2 border-ink-950 pb-5">
        <div className="flex items-start justify-between gap-6">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-indigo-600">
              Project brief · {internal ? "internal" : "for the client"}
            </p>
            <h1 className="mt-1.5 font-serif text-3xl leading-tight text-ink-950">
              {project.title || (internal ? "Client project — title to be confirmed" : "Project scope")}
            </h1>
            <p className="mt-2 text-[12px] text-slate-500">
              Prepared {fmtDate(meta.generatedAt)}
              {internal && ` · ${stats.confirmed} confirmed · ${stats.unclear} unclear · ${stats.missing} open`}
            </p>
          </div>
          <div className="shrink-0 text-right text-[10px] uppercase tracking-[0.14em] text-slate-400">
            <p className="font-bold text-ink-900">BriefReady</p>
            <p className="mt-0.5">Scoping aid</p>
          </div>
        </div>
      </header>

      <section className="mb-8">
        <h2 className="mb-2 font-serif text-lg text-ink-950">Summary</h2>
        {internal ? (
          <>
            <p>{project.summary}</p>
            {gaps?.statement && <p className="mt-2 text-[12px] font-semibold text-amber-800">{gaps.statement}</p>}
            {meta.engine === "deterministic" ? (
              <p className="mt-2 text-[11px] text-slate-500">
                Produced by the built-in rule engine — every line traces to a phrase in the client&apos;s message.
              </p>
            ) : (
              <p className="mt-2 text-[11px] text-slate-500">Produced with the language model {meta.model} via OpenRouter.</p>
            )}
          </>
        ) : (
          <p>
            This scope was prepared from the project request you sent. Items marked TBC are decisions the request does not
            settle, and the questions at the end are what we need from you before work can be estimated.
          </p>
        )}
      </section>

      {internal
        ? TYPE_ORDER.map((type) => {
            const items = requirements.filter((r) => r.type === type);
            if (!items.length) return null;
            return (
              <section key={type} className="mb-7">
                <h2 className="mb-2 border-b border-slate-200 pb-1 font-serif text-lg text-ink-950">{TYPE_HEADING[type]}</h2>
                <ul className="space-y-2.5">
                  {items.map((item) => (
                    <li key={item.id} className="break-inside-avoid">
                      <div className="flex items-start gap-2">
                        <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" aria-hidden="true" />
                        <div>
                          <p>
                            {item.text}
                            {item.status === "unclear" && (
                              <span className="ml-1.5 rounded bg-amber-100 px-1 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900">
                                unclear
                              </span>
                            )}
                            {item.status === "missing" && (
                              <span className="ml-1.5 rounded bg-slate-200 px-1 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-700">
                                TBC
                              </span>
                            )}
                          </p>
                          {item.evidence && (
                            <p className="mt-0.5 border-l-2 border-slate-200 pl-2 font-mono text-[11px] leading-5 text-slate-500">
                              &ldquo;{item.evidence}&rdquo;
                            </p>
                          )}
                          {item.impact && <p className="mt-0.5 text-[11px] italic text-slate-500">{item.impact}</p>}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })
        : (
          <>
            <section className="mb-7">
              <h2 className="mb-2 border-b border-slate-200 pb-1 font-serif text-lg text-ink-950">Confirmed scope</h2>
              {confirmed.length === 0 ? (
                <p className="text-slate-600">No requirement is confirmed yet. The points below need your answers first.</p>
              ) : (
                TYPE_ORDER.map((type) => {
                  const items = confirmed.filter((r) => r.type === type);
                  if (!items.length) return null;
                  return (
                    <div key={type} className="mb-4">
                      <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        {TYPE_HEADING[type]}
                      </h3>
                      <ul className="space-y-1.5">
                        {items.map((item) => (
                          <li key={item.id} className="flex items-start gap-2 break-inside-avoid">
                            <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" aria-hidden="true" />
                            <span>{item.text}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })
              )}
            </section>

            {open.length > 0 && (
              <section className="mb-7">
                <h2 className="mb-2 border-b border-slate-200 pb-1 font-serif text-lg text-ink-950">To be confirmed</h2>
                <ul className="space-y-1.5">
                  {open.map((item) => (
                    <li key={item.id} className="flex items-start gap-2 break-inside-avoid">
                      <span className="mt-[5px] inline-block h-3 w-3 shrink-0 border border-slate-400" aria-hidden="true" />
                      <span>
                        {item.text}
                        <span className="ml-1.5 text-[10px] font-bold uppercase tracking-wide text-amber-700">TBC</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}

      <section className="mb-7">
        <h2 className="mb-2 border-b border-slate-200 pb-1 font-serif text-lg text-ink-950">Deliverables checklist</h2>
        <ul className="space-y-1.5">
          {checklist.map((row) => (
            <li key={row.id} className="flex items-start gap-2 break-inside-avoid">
              <span
                className="mt-[5px] inline-block h-3 w-3 shrink-0 border border-slate-400 text-center text-[9px] leading-3"
                aria-hidden="true"
              >
                {checked[row.id] ? "x" : ""}
              </span>
              <span className={row.status === "tbc" ? "text-slate-600" : ""}>
                {row.text}
                {row.status === "tbc" && (
                  <span className="ml-1.5 text-[10px] font-bold uppercase tracking-wide text-amber-700">TBC</span>
                )}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {questions.length > 0 && (
        <section className="mb-7">
          <h2 className="mb-2 border-b border-slate-200 pb-1 font-serif text-lg text-ink-950">Questions for the client</h2>
          <ol className="space-y-1.5">
            {questions.map((question, index) => (
              <li key={question.id} className="flex gap-2 break-inside-avoid">
                <span className="shrink-0 font-mono text-[11px] text-slate-400">{index + 1}.</span>
                <span>
                  {question.text}
                  {internal && (
                    <span className="ml-1.5 text-[10px] uppercase tracking-wide text-slate-400">
                      {question.priority === 1 ? "blocking" : question.priority === 2 ? "important" : "optional"}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {internal && log.length > 0 && (
        <section className="mb-7">
          <h2 className="mb-2 border-b border-slate-200 pb-1 font-serif text-lg text-ink-950">
            Corrections made to the tool&apos;s reading
          </h2>
          <ul className="space-y-1">
            {log.map((entry) => (
              <li key={entry.id} className="text-[12px] text-slate-600">
                {entry.type} ({entry.requirementId})
              </li>
            ))}
          </ul>
        </section>
      )}

      <footer className="mt-10 border-t border-slate-200 pt-4 text-[11px] leading-5 text-slate-500">
        <p>
          {internal
            ? "This draft was generated from the client's written message only. Points marked unclear or TBC are decisions that message does not settle — they have not been guessed. Review every line and confirm the open questions with the client before quoting, scheduling or starting work."
            : "Prepared from the project request you sent. Items marked TBC are decisions this scope does not settle, and the questions listed are what we need before the work can be estimated."}
        </p>
        <p className="mt-1.5">
          BriefReady is a scoping aid. It is not a contract, a quote or a substitute for professional judgement.
        </p>
      </footer>
    </article>
  );
}
