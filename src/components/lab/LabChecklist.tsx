import React from "react";

interface LabChecklistProps {
  steps: string[];
  targetNote: string;
}

export function LabChecklist({ steps, targetNote }: LabChecklistProps) {
  return (
    <details className="group rounded-xl border border-slate-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70">
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs select-none">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold uppercase tracking-wider text-slate-600 dark:text-zinc-300">
            Cara Uji (3 Langkah)
          </span>
          <span className="hidden text-slate-400 sm:inline">·</span>
          <span className="text-slate-600 dark:text-zinc-400">
            <strong className="font-medium text-sky-700 dark:text-sky-400">
              Target:
            </strong>{" "}
            {targetNote}
          </span>
        </div>
        <span className="text-[11px] font-medium text-slate-500 transition-transform group-open:rotate-180 dark:text-zinc-400">
          ▾
        </span>
      </summary>

      <div className="border-t border-slate-200 px-4 py-3 dark:border-zinc-800">
        <ol className="grid gap-2 text-xs text-slate-700 dark:text-zinc-300 sm:grid-cols-3">
          {steps.map((step, index) => (
            <li
              key={step}
              className="flex items-start gap-2 rounded-lg border border-slate-200/80 bg-slate-50 p-2.5 dark:border-zinc-800 dark:bg-zinc-950/60"
            >
              <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-600 text-[11px] font-bold text-white dark:bg-sky-500">
                {index + 1}
              </span>
              <span className="leading-snug">{step}</span>
            </li>
          ))}
        </ol>
      </div>
    </details>
  );
}
