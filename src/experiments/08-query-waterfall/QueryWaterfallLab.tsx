import React, { useState, useSyncExternalStore } from "react";
import {
  QueryClient,
  QueryClientProvider,
  useQueries,
  useQuery,
} from "@tanstack/react-query";
import { RenderCounter } from "@/components/RenderCounter";
import { LabChecklist } from "@/components/lab/LabChecklist";
import {
  LabComparisonStrip,
  useLabComparison,
  type LabMetricItem,
} from "@/components/lab/LabComparisonStrip";
import { LabDetailsAccordion } from "@/components/lab/LabDetailsAccordion";
import { LabModeToggle, type LabMode } from "@/components/lab/LabModeToggle";
import {
  fetchPlanDtsSchedule,
  fetchPlantMaster,
  fetchPoSummaryStats,
  fetchSupplierFilterOptions,
  getWaterfallSnapshot,
  resetWaterfallTimeline,
  subscribeWaterfall,
  type PlanDtsRow,
  type PlantItem,
  type PoSummaryStats,
} from "./waterfallApi";

const PERIOD_OPTIONS = ["2026-Q1", "2026-Q2", "2026-Q3"] as const;
type PeriodOption = (typeof PERIOD_OPTIONS)[number];

function WaterfallTimelineChart() {
  const snap = useSyncExternalStore(
    subscribeWaterfall,
    getWaterfallSnapshot,
    getWaterfallSnapshot,
  );
  const entries = Object.values(snap.entries);
  const scaleMaxMs = Math.max(
    1300,
    snap.totalElapsedMs ?? 0,
    ...entries.map((e) => e.endMs ?? 0),
  );

  return (
    <section
      aria-label="Request waterfall timeline"
      className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
            Timeline Eksekusi Query (Waterfall vs Parallel)
          </h2>
          <p className="text-xs text-slate-600 dark:text-zinc-400">
            Visualisasi kapan masing-masing query mulai dan selesai sejak halaman
            dimuat.
          </p>
        </div>
        <div className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 font-mono text-xs tabular-nums text-sky-900 dark:border-sky-500/30 dark:bg-sky-950/30 dark:text-sky-200">
          Total Load Time:{" "}
          <strong>
            {snap.totalElapsedMs !== null
              ? `${snap.totalElapsedMs} ms`
              : "Loading..."}
          </strong>
        </div>
      </div>

      <div className="space-y-2.5">
        {entries.map((entry) => {
          const leftPct = Math.min(100, (entry.startMs / scaleMaxMs) * 100);
          const widthPct =
            entry.durationMs !== null
              ? Math.max(3, Math.min(100 - leftPct, (entry.durationMs / scaleMaxMs) * 100))
              : entry.status === "fetching"
                ? 12
                : 0;

          return (
            <div key={entry.id} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700 dark:text-zinc-300">
                  {entry.label}
                </span>
                <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-zinc-400">
                  {entry.status === "idle"
                    ? "Menunggu query sebelumnya..."
                    : entry.status === "fetching"
                      ? `Mulai @ ${entry.startMs}ms (fetching...)`
                      : `${entry.startMs}ms → ${entry.endMs}ms (${entry.durationMs}ms)`}
                </span>
              </div>
              <div className="relative h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-zinc-800">
                {entry.status !== "idle" ? (
                  <div
                    className={`absolute top-0 h-full rounded-full transition-all ${
                      entry.status === "fetching"
                        ? "animate-pulse bg-amber-500"
                        : "bg-sky-600 dark:bg-sky-500"
                    }`}
                    style={{
                      left: `${leftPct}%`,
                      width: `${widthPct}%`,
                    }}
                  />
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function SharedPlanDtsView({
  plants,
  suppliers,
  summary,
  dtsRows,
  isLoadingAny,
}: {
  plants?: PlantItem[];
  suppliers?: string[];
  summary?: PoSummaryStats;
  dtsRows?: PlanDtsRow[];
  isLoadingAny: boolean;
}) {
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900/60">
          <div className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
            Total PO
          </div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-zinc-100">
            {summary ? summary.totalPo : "..."}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900/60">
          <div className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
            On Progress
          </div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
            {summary ? summary.onProgress : "..."}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900/60">
          <div className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
            Delay
          </div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-rose-600 dark:text-rose-400">
            {summary ? summary.delay : "..."}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900/60">
          <div className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
            Delivered
          </div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {summary ? summary.delivered : "..."}
          </div>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-zinc-800 dark:bg-zinc-900/60">
          <div className="font-semibold text-slate-900 dark:text-zinc-100">
            Plant Master ({plants?.length ?? 0})
          </div>
          <ul className="mt-2 space-y-1 text-slate-600 dark:text-zinc-400">
            {plants ? (
              plants.map((p) => (
                <li key={p.code}>
                  <code className="font-mono">{p.code}</code> — {p.name}
                </li>
              ))
            ) : (
              <li>Memuat daftar plant...</li>
            )}
          </ul>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-zinc-800 dark:bg-zinc-900/60">
          <div className="font-semibold text-slate-900 dark:text-zinc-100">
            Supplier Filter Options ({suppliers?.length ?? 0})
          </div>
          <ul className="mt-2 space-y-1 text-slate-600 dark:text-zinc-400">
            {suppliers ? (
              suppliers.map((s) => <li key={s}>{s}</li>)
            ) : (
              <li>Memuat daftar supplier...</li>
            )}
          </ul>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/60">
        <table className="w-full border-collapse text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
            <tr>
              <th className="px-3 py-2.5">PO Number</th>
              <th className="px-3 py-2.5">Supplier</th>
              <th className="px-3 py-2.5">Plant</th>
              <th className="px-3 py-2.5">DTS Date</th>
              <th className="px-3 py-2.5 text-right">Qty</th>
              <th className="px-3 py-2.5">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
            {dtsRows ? (
              dtsRows.map((row) => (
                <tr key={row.id}>
                  <td className="px-3 py-2 font-mono font-medium text-slate-900 dark:text-zinc-100">
                    {row.poNumber}
                  </td>
                  <td className="px-3 py-2 text-slate-700 dark:text-zinc-300">
                    {row.supplier}
                  </td>
                  <td className="px-3 py-2 text-slate-600 dark:text-zinc-400">
                    {row.plant}
                  </td>
                  <td className="px-3 py-2 font-mono text-slate-600 dark:text-zinc-400">
                    {row.dtsDate}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-900 dark:text-zinc-100">
                    {row.qty}
                  </td>
                  <td className="px-3 py-2 font-semibold">{row.status}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td
                  colSpan={6}
                  className="px-3 py-6 text-center text-slate-500 dark:text-zinc-400"
                >
                  {isLoadingAny
                    ? "Menunggu data Plan DTS selesai dimuat..."
                    : "Belum ada data."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function BrokenWaterfallWorkspace({
  period,
  runId,
}: {
  period: PeriodOption;
  runId: number;
}) {
  const plantsQuery = useQuery({
    queryKey: ["waterfall-broken", "plants", runId],
    queryFn: fetchPlantMaster,
  });

  const suppliersQuery = useQuery({
    queryKey: ["waterfall-broken", "suppliers", runId],
    queryFn: fetchSupplierFilterOptions,
    enabled: Boolean(plantsQuery.data),
  });

  const summaryQuery = useQuery({
    queryKey: ["waterfall-broken", "summary", period, runId],
    queryFn: () => fetchPoSummaryStats(period),
    enabled: Boolean(suppliersQuery.data),
  });

  const dtsQuery = useQuery({
    queryKey: ["waterfall-broken", "dts", period, runId],
    queryFn: () => fetchPlanDtsSchedule(period),
    enabled: Boolean(summaryQuery.data),
  });

  return (
    <SharedPlanDtsView
      plants={plantsQuery.data}
      suppliers={suppliersQuery.data}
      summary={summaryQuery.data}
      dtsRows={dtsQuery.data}
      isLoadingAny={
        plantsQuery.isLoading ||
        suppliersQuery.isLoading ||
        summaryQuery.isLoading ||
        dtsQuery.isLoading
      }
    />
  );
}

function OptimizedParallelWorkspace({
  period,
  runId,
}: {
  period: PeriodOption;
  runId: number;
}) {
  const [plantsQuery, suppliersQuery, summaryQuery, dtsQuery] = useQueries({
    queries: [
      {
        queryKey: ["waterfall-opt", "plants", runId],
        queryFn: fetchPlantMaster,
      },
      {
        queryKey: ["waterfall-opt", "suppliers", runId],
        queryFn: fetchSupplierFilterOptions,
      },
      {
        queryKey: ["waterfall-opt", "summary", period, runId],
        queryFn: () => fetchPoSummaryStats(period),
      },
      {
        queryKey: ["waterfall-opt", "dts", period, runId],
        queryFn: () => fetchPlanDtsSchedule(period),
      },
    ],
  });

  return (
    <SharedPlanDtsView
      plants={plantsQuery.data}
      suppliers={suppliersQuery.data}
      summary={summaryQuery.data}
      dtsRows={dtsQuery.data}
      isLoadingAny={
        plantsQuery.isLoading ||
        suppliersQuery.isLoading ||
        summaryQuery.isLoading ||
        dtsQuery.isLoading
      }
    />
  );
}

export function QueryWaterfallLab() {
  const [mode, setMode] = useState<LabMode>("broken");
  const [period, setPeriod] = useState<PeriodOption>("2026-Q2");
  const [runId, setRunId] = useState(1);

  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: false,
            refetchOnWindowFocus: false,
            cacheTime: 0,
          },
        },
      }),
  );

  const { snapshots, recordSnapshot, clearSnapshots } =
    useLabComparison("exp-08");

  const getCurrentMetrics = (activeMode: LabMode): LabMetricItem[] => {
    const snap = getWaterfallSnapshot();
    const entries = Object.values(snap.entries);
    const doneCount = entries.filter((e) => e.status === "done").length;
    const elapsed = snap.totalElapsedMs ?? 0;
    return [
      {
        label: "Total Load Time",
        value: snap.totalElapsedMs !== null ? `${elapsed}` : "Pending",
        numericValue: snap.totalElapsedMs !== null ? elapsed : undefined,
        unit: snap.totalElapsedMs !== null ? "ms" : undefined,
      },
      {
        label: "Queries Done",
        value: `${doneCount} / ${entries.length}`,
      },
      {
        label: "Execution",
        value: activeMode === "broken" ? "Sequential" : "Parallel",
      },
    ];
  };

  const triggerFreshRun = (nextMode: LabMode, nextPeriod: PeriodOption) => {
    const snap = getWaterfallSnapshot();
    if (nextMode !== mode && snap.totalElapsedMs !== null) {
      recordSnapshot(mode, getCurrentMetrics(mode));
    }
    queryClient.clear();
    resetWaterfallTimeline();
    setMode(nextMode);
    setPeriod(nextPeriod);
    setRunId((id) => id + 1);
  };

  return (
    <QueryClientProvider client={queryClient}>
      <div className="space-y-5">
        <LabModeToggle
          mode={mode}
          onChange={(nextMode) => triggerFreshRun(nextMode, period)}
          brokenLabel="Broken Mode (Sequential Waterfall)"
          optimizedLabel="Optimized Mode (Parallel useQueries)"
          brokenHint="4 query independen dirantai memakai enabled: !!prev.data, sehingga request ke-2..4 menunggu request sebelumnya selesai (~1.260 ms total)."
          optimizedHint="Semua 4 query independen dijalankan serentak lewat useQueries() pada t = 0ms, sehingga waktu tunggu maksimal mengikuti query paling lambat (~380 ms)."
          rightSlot={<RenderCounter label="LabRoot" />}
        />

        <LabChecklist
          steps={[
            "Di Broken Mode, klik Jalankan Fetch Ulang dan perhatikan batang timeline yang berurutan (tangga).",
            "Catat Total Load Time (~1.260 ms) karena 4 API menunggu satu sama lain.",
            "Pindah ke Optimized Mode lalu lihat keempat batang jalan berbarengan (~380 ms).",
          ]}
          targetNote="Di Optimized Mode, keempat query dimulai bersamaan di ~0ms dan Total Load Time turun ~3x lipat."
        />

        <LabComparisonStrip
          mode={mode}
          snapshots={snapshots}
          onRecordCurrent={() => recordSnapshot(mode, getCurrentMetrics(mode))}
          onClear={clearSnapshots}
        />

        <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label
              htmlFor="period-select"
              className="font-semibold text-slate-700 dark:text-zinc-300"
            >
              Periode DTS:
            </label>
            <select
              id="period-select"
              value={period}
              onChange={(e) =>
                triggerFreshRun(mode, e.target.value as PeriodOption)
              }
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            >
              {PERIOD_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => triggerFreshRun(mode, period)}
            className="rounded-lg bg-sky-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-700 active:scale-[0.98]"
          >
            Jalankan Fetch Ulang (Cold Load)
          </button>
        </section>

        <WaterfallTimelineChart />

        {mode === "broken" ? (
          <BrokenWaterfallWorkspace
            key={`broken-${runId}`}
            period={period}
            runId={runId}
          />
        ) : (
          <OptimizedParallelWorkspace
            key={`opt-${runId}`}
            period={period}
            runId={runId}
          />
        )}

        <LabDetailsAccordion title="Catatan Teknis: Menghindari Sequential Waterfall di TanStack Query">
          <ul className="list-disc space-y-1.5 pl-4">
            <li>
              <strong>Anti-pattern:</strong> Memberi <code>enabled: !!queryA.data</code>{" "}
              pada query B/C/D padahal payload B/C/D sebenarnya tidak
              membutuhkan hasil A (hanya butuh filter/period yang sama).
            </li>
            <li>
              <strong>Solusi:</strong> Jalankan query independen secara paralel
              memakai <code>useQueries()</code> atau beberapa <code>useQuery</code>{" "}
              tanpa rantai <code>enabled</code> buatan.
            </li>
          </ul>
        </LabDetailsAccordion>
      </div>
    </QueryClientProvider>
  );
}
