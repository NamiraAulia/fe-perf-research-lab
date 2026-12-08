import React from "react";
import Link from "next/link";

interface LabShellProps {
  labNumber: string;
  category: string;
  title: string;
  summary: string;
  currentPath: string;
  children: React.ReactNode;
}

export function LabShell({
  labNumber,
  category,
  title,
  summary,
  currentPath,
  children,
}: LabShellProps) {
  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 dark:bg-zinc-950 dark:text-zinc-100">
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <header className="space-y-3 border-b border-slate-200 pb-5 dark:border-zinc-800">
          <nav
            aria-label="Breadcrumbs"
            className="breadcrumb text-xs font-medium text-slate-600 dark:text-zinc-400"
          >
            <ol>
              <li>
                <Link
                  href="/"
                  className="inline-flex items-center rounded px-1 py-0.5 text-sky-700 underline-offset-4 hover:underline dark:text-sky-400"
                >
                  All Experiments
                </Link>
              </li>
              <li>
                <Link
                  href={currentPath}
                  aria-current="page"
                  className="inline-flex items-center rounded px-1 py-0.5 font-semibold text-slate-900 dark:text-zinc-100"
                >
                  {labNumber}
                </Link>
              </li>
            </ol>
          </nav>

          <div className="space-y-2 lab-prose">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-md border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-sky-800 dark:text-sky-300">
                {labNumber}
              </span>
              <span className="inline-flex items-center rounded-md border border-slate-300 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
                {category}
              </span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {title}
            </h1>
            <p className="max-w-3xl text-sm leading-relaxed text-slate-600 dark:text-zinc-400">
              {summary}
            </p>
          </div>
        </header>

        {children}
      </div>
    </main>
  );
}
