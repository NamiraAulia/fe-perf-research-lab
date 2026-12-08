import React from "react";

interface LabDetailsAccordionProps {
  title?: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}

export function LabDetailsAccordion({
  title = "Catatan Teknis & Referensi Codebase",
  children,
  defaultOpen = false,
}: LabDetailsAccordionProps) {
  return (
    <details
      open={defaultOpen}
      className="group rounded-xl border border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/60"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-slate-800 select-none hover:bg-slate-50 dark:text-zinc-200 dark:hover:bg-zinc-900">
        <span>{title}</span>
        <span
          aria-hidden="true"
          className="text-xs font-mono text-slate-500 transition-transform group-open:rotate-180 dark:text-zinc-400"
        >
          ▼
        </span>
      </summary>
      <div className="border-t border-slate-200 px-4 py-3.5 text-xs leading-relaxed text-slate-600 dark:border-zinc-800 dark:text-zinc-300 lab-prose">
        {children}
      </div>
    </details>
  );
}
