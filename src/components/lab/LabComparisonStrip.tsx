import React, { useCallback, useEffect, useState } from "react";
import type { LabMode } from "./LabModeToggle";

export interface LabMetricItem {
  label: string;
  value: string | number;
  numericValue?: number;
  unit?: string;
  lowerIsBetter?: boolean;
}

export interface LabModeSnapshot {
  capturedAt: string;
  metrics: LabMetricItem[];
}

export interface LabComparisonState {
  broken: LabModeSnapshot | null;
  optimized: LabModeSnapshot | null;
}

const EMPTY_STATE: LabComparisonState = {
  broken: null,
  optimized: null,
};

function getStorageKey(labId: string) {
  return `fe-perf-lab:compare:${labId}`;
}

export function useLabComparison(labId: string) {
  const [snapshots, setSnapshots] = useState<LabComparisonState>(EMPTY_STATE);

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(getStorageKey(labId));
      if (!raw) return;
      const parsed = JSON.parse(raw) as LabComparisonState;
      if (parsed && typeof parsed === "object") {
        setSnapshots({
          broken: parsed.broken ?? null,
          optimized: parsed.optimized ?? null,
        });
      }
    } catch {
      // Ignore storage errors in restricted environments.
    }
  }, [labId]);

  const persist = useCallback(
    (next: LabComparisonState) => {
      setSnapshots(next);
      try {
        window.sessionStorage.setItem(getStorageKey(labId), JSON.stringify(next));
      } catch {
        // Ignore storage errors.
      }
    },
    [labId]
  );

  const recordSnapshot = useCallback(
    (mode: LabMode, metrics: LabMetricItem[]) => {
      const capturedAt = new Date().toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      setSnapshots((prev) => {
        const next: LabComparisonState = {
          ...prev,
          [mode]: { capturedAt, metrics },
        };
        try {
          window.sessionStorage.setItem(
            getStorageKey(labId),
            JSON.stringify(next)
          );
        } catch {
          // Ignore storage errors.
        }
        return next;
      });
    },
    [labId]
  );

  const clearSnapshots = useCallback(() => {
    persist(EMPTY_STATE);
  }, [persist]);

  return {
    snapshots,
    recordSnapshot,
    clearSnapshots,
  };
}

/**
 * Reads live counts from RenderCounter elements inside a container
 * without triggering extra React renders.
 */
export function readRenderCounters(
  container: HTMLElement | null
): Record<string, number> {
  if (!container) return {};
  const result: Record<string, number> = {};
  const nodes = container.querySelectorAll<HTMLElement>(
    '[data-testid^="render-counter-"]'
  );
  nodes.forEach((node) => {
    const testId = node.getAttribute("data-testid") ?? "";
    const label = testId.replace(/^render-counter-/, "");
    const countText = node.querySelector("strong")?.textContent ?? "";
    const parsed = Number.parseInt(countText.replace(/[^\d]/g, ""), 10);
    if (label && Number.isFinite(parsed)) {
      result[label] = parsed;
    }
  });
  return result;
}

interface LabComparisonStripProps {
  mode: LabMode;
  snapshots: LabComparisonState;
  onRecordCurrent?: () => void;
  onClear: () => void;
}

function formatDeltaBadge(
  brokenItem: LabMetricItem,
  optimizedItem: LabMetricItem
) {
  if (
    typeof brokenItem.numericValue !== "number" ||
    typeof optimizedItem.numericValue !== "number"
  ) {
    return null;
  }

  const b = brokenItem.numericValue;
  const o = optimizedItem.numericValue;
  const lowerIsBetter = brokenItem.lowerIsBetter !== false;
  const unit = brokenItem.unit ? ` ${brokenItem.unit}` : "";

  if (b === 0 && o === 0) {
    return {
      label: brokenItem.label,
      summary: `0 → 0${unit}`,
      tone: "neutral" as const,
    };
  }

  const diffPct =
    b > 0 ? (((o - b) / b) * 100).toFixed(1) : o > 0 ? "+∞" : "0.0";
  const improved = lowerIsBetter ? o < b : o > b;
  const regressed = lowerIsBetter ? o > b : o < b;

  return {
    label: brokenItem.label,
    summary: `${b.toLocaleString()}${unit} → ${o.toLocaleString()}${unit} (${
      typeof diffPct === "string" && Number(diffPct) > 0 ? `+${diffPct}` : diffPct
    }%)`,
    tone: improved
      ? ("improved" as const)
      : regressed
        ? ("regressed" as const)
        : ("neutral" as const),
  };
}

export function LabComparisonStrip({
  mode,
  snapshots,
  onRecordCurrent,
  onClear,
}: LabComparisonStripProps) {
  const hasAnySnapshot = Boolean(snapshots.broken || snapshots.optimized);

  const deltas =
    snapshots.broken && snapshots.optimized
      ? snapshots.broken.metrics
          .map((brokenMetric, idx) => {
            const optMetric = snapshots.optimized?.metrics[idx];
            if (!optMetric) return null;
            return formatDeltaBadge(brokenMetric, optMetric);
          })
          .filter((item): item is NonNullable<typeof item> => item !== null)
      : [];

  const emptyHint = onRecordCurrent
    ? "Belum ada snapshot. Uji Broken/Optimized lalu pindah mode atau klik Catat Hasil."
    : "Belum ada snapshot. Buka route Broken dan Optimized untuk merekam hasil otomatis.";

  const recordButton = onRecordCurrent ? (
    <button
      type="button"
      onClick={onRecordCurrent}
      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition active:scale-[0.98] ${
        mode === "broken"
          ? "bg-rose-600 hover:bg-rose-700 dark:bg-rose-500"
          : "bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500"
      }`}
    >
      <span aria-hidden="true">{mode === "broken" ? "⚠" : "✓"}</span>
      <span>Catat Hasil {mode === "broken" ? "Broken" : "Optimized"}</span>
    </button>
  ) : null;

  if (!hasAnySnapshot) {
    return (
      <section
        aria-label="Perbandingan hasil Broken vs Optimized"
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-slate-300 bg-white/70 px-4 py-2.5 dark:border-zinc-700 dark:bg-zinc-900/50"
      >
        <div className="text-xs text-slate-600 dark:text-zinc-400">
          <span className="font-semibold text-slate-700 dark:text-zinc-200">
            Snapshot Perbandingan:
          </span>{" "}
          {emptyHint}
        </div>
        {recordButton}
      </section>
    );
  }

  return (
    <section
      aria-label="Perbandingan hasil Broken vs Optimized"
      className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-zinc-300">
            Snapshot Perbandingan (Broken vs Optimized)
          </h2>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-zinc-400">
            {onRecordCurrent
              ? "Hasil otomatis tersimpan saat berpindah mode, atau klik tombol catat setelah selesai menguji mode aktif."
              : "Snapshot direkam otomatis saat membuka masing-masing route."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {recordButton}
          <button
            type="button"
            onClick={onClear}
            className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            Reset Snapshot
          </button>
        </div>
      </div>

      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {/* Broken card */}
        <div
          className={`rounded-lg border p-3 ${
            snapshots.broken
              ? "border-rose-300/80 bg-rose-50/50 dark:border-rose-500/30 dark:bg-rose-950/20"
              : "border-dashed border-slate-300 bg-slate-50/70 dark:border-zinc-700 dark:bg-zinc-950/50"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-800 dark:text-rose-300">
              <span aria-hidden="true">⚠</span>
              <span>Broken Mode</span>
            </span>
            {snapshots.broken ? (
              <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-zinc-400">
                {snapshots.broken.capturedAt}
              </span>
            ) : null}
          </div>

          {snapshots.broken ? (
            <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs sm:grid-cols-3">
              {snapshots.broken.metrics.map((m) => (
                <div key={m.label}>
                  <dt className="text-[11px] text-slate-500 dark:text-zinc-400">
                    {m.label}
                  </dt>
                  <dd className="font-mono font-semibold tabular-nums text-slate-900 dark:text-zinc-100">
                    {m.value}
                    {m.unit ? ` ${m.unit}` : ""}
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="mt-2 text-xs text-slate-500 dark:text-zinc-400">
              {onRecordCurrent
                ? "Belum ada snapshot. Jalankan aksi di Broken Mode lalu klik Catat Hasil."
                : "Belum ada snapshot. Buka route Broken untuk merekam otomatis."}
            </p>
          )}
        </div>

        {/* Optimized card */}
        <div
          className={`rounded-lg border p-3 ${
            snapshots.optimized
              ? "border-emerald-300/80 bg-emerald-50/50 dark:border-emerald-500/30 dark:bg-emerald-950/20"
              : "border-dashed border-slate-300 bg-slate-50/70 dark:border-zinc-700 dark:bg-zinc-950/50"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              <span aria-hidden="true">✓</span>
              <span>Optimized Mode</span>
            </span>
            {snapshots.optimized ? (
              <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-zinc-400">
                {snapshots.optimized.capturedAt}
              </span>
            ) : null}
          </div>

          {snapshots.optimized ? (
            <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs sm:grid-cols-3">
              {snapshots.optimized.metrics.map((m) => (
                <div key={m.label}>
                  <dt className="text-[11px] text-slate-500 dark:text-zinc-400">
                    {m.label}
                  </dt>
                  <dd className="font-mono font-semibold tabular-nums text-slate-900 dark:text-zinc-100">
                    {m.value}
                    {m.unit ? ` ${m.unit}` : ""}
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="mt-2 text-xs text-slate-500 dark:text-zinc-400">
              {onRecordCurrent
                ? "Belum ada snapshot. Jalankan aksi di Optimized Mode lalu klik Catat Hasil."
                : "Belum ada snapshot. Buka route Optimized untuk merekam otomatis."}
            </p>
          )}
        </div>
      </div>

      {deltas.length > 0 ? (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3 dark:border-zinc-800">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-zinc-400">
            Selisih:
          </span>
          {deltas.map((d) => (
            <span
              key={d.label}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] tabular-nums ${
                d.tone === "improved"
                  ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-950/30 dark:text-emerald-300"
                  : d.tone === "regressed"
                    ? "border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-500/40 dark:bg-rose-950/30 dark:text-rose-300"
                    : "border-slate-300 bg-slate-100 text-slate-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
              }`}
            >
              <span className="font-sans font-medium">{d.label}:</span>
              <strong className="font-semibold">{d.summary}</strong>
            </span>
          ))}
        </div>
      ) : null}
    </section>
  );
}
