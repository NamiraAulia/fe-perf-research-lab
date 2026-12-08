import React from "react";

export type LabMode = "broken" | "optimized";

interface LabModeToggleProps {
  mode: LabMode;
  onChange: (nextMode: LabMode) => void;
  brokenLabel?: string;
  optimizedLabel?: string;
  brokenHint: string;
  optimizedHint: string;
  rightSlot?: React.ReactNode;
}

export function LabModeToggle({
  mode,
  onChange,
  brokenLabel = "Broken Mode (Masalah)",
  optimizedLabel = "Optimized Mode (Solusi)",
  brokenHint,
  optimizedHint,
  rightSlot,
}: LabModeToggleProps) {
  const isBroken = mode === "broken";

  return (
    <section
      aria-label="Mode eksperimen"
      className={`rounded-xl border p-4 transition-colors ${
        isBroken
          ? "border-rose-300 bg-rose-50/70 dark:border-rose-500/40 dark:bg-rose-950/20"
          : "border-emerald-300 bg-emerald-50/70 dark:border-emerald-500/40 dark:bg-emerald-950/20"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Pilih mode simulasi"
          className="inline-flex flex-wrap gap-1.5 rounded-lg border border-slate-300 bg-white p-1 dark:border-zinc-700 dark:bg-zinc-900"
        >
          <button
            type="button"
            aria-pressed={isBroken}
            onClick={() => onChange("broken")}
            className={`inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-semibold transition active:scale-[0.98] ${
              isBroken
                ? "bg-rose-600 text-white shadow-sm dark:bg-rose-500"
                : "text-slate-700 hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            }`}
          >
            <span aria-hidden="true">⚠</span>
            <span>{brokenLabel}</span>
          </button>

          <button
            type="button"
            aria-pressed={!isBroken}
            onClick={() => onChange("optimized")}
            className={`inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-semibold transition active:scale-[0.98] ${
              !isBroken
                ? "bg-emerald-600 text-white shadow-sm dark:bg-emerald-500"
                : "text-slate-700 hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            }`}
          >
            <span aria-hidden="true">✓</span>
            <span>{optimizedLabel}</span>
          </button>
        </div>

        {rightSlot ? <div className="flex items-center gap-2">{rightSlot}</div> : null}
      </div>

      <p
        className={`mt-2.5 text-xs leading-relaxed ${
          isBroken
            ? "text-rose-900 dark:text-rose-200"
            : "text-emerald-900 dark:text-emerald-200"
        }`}
      >
        <strong className="font-semibold">
          {isBroken ? "Kondisi Broken: " : "Kondisi Optimized: "}
        </strong>
        {isBroken ? brokenHint : optimizedHint}
      </p>
    </section>
  );
}
