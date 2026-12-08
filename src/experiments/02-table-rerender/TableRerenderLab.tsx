import React, {
  useCallback,
  useMemo,
  useRef,
  useState,
  useEffect,
} from "react";
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type Row,
} from "@tanstack/react-table";
import { RenderCounter } from "@/components/RenderCounter";
import { LabChecklist } from "@/components/lab/LabChecklist";
import {
  LabComparisonStrip,
  useLabComparison,
  type LabMetricItem,
} from "@/components/lab/LabComparisonStrip";
import { LabDetailsAccordion } from "@/components/lab/LabDetailsAccordion";
import { LabModeToggle } from "@/components/lab/LabModeToggle";
import {
  PO_STAMPING_DATASET,
  PO_STATUS_OPTIONS,
  PO_SUPPLIER_OPTIONS,
  type PoStampingRow,
  type PoStampingStatus,
} from "./poStampingData";

type LabMode = "broken" | "optimized";

interface MetricsSnapshot {
  lastActionLabel: string;
  lastActionDurationMs: number;
  lastRowCommitsDelta: number;
  burstAvgMsPerStep: number | null;
  burstTotalMs: number | null;
  burstTotalRowCommits: number | null;
}

const STATUS_BADGE_CLASS: Record<PoStampingStatus, string> = {
  Delay: "text-red-600 dark:text-red-400 font-semibold",
  "On Progress": "text-amber-600 dark:text-amber-400 font-semibold",
  Delivered: "text-emerald-600 dark:text-emerald-400 font-semibold",
  Partial: "text-blue-600 dark:text-blue-400 font-semibold",
};

const columnHelper = createColumnHelper<PoStampingRow>();

function buildPoColumns(
  onSelectPo: (row: PoStampingRow) => void,
  selectedPoId: number | null
): ColumnDef<PoStampingRow, unknown>[] {
  return [
    columnHelper.accessor("poNumber", {
      header: "PO NUMBER",
      cell: (info) => (
        <span className="font-mono text-xs font-medium text-neutral-900 dark:text-neutral-100">
          {String(info.getValue())}
        </span>
      ),
    }) as ColumnDef<PoStampingRow, unknown>,
    columnHelper.accessor("supplierCode", {
      header: "SUPPLIER CODE",
      cell: (info) => (
        <span className="font-mono text-xs text-neutral-600 dark:text-neutral-400">
          {String(info.getValue())}
        </span>
      ),
    }) as ColumnDef<PoStampingRow, unknown>,
    columnHelper.accessor("supplierName", {
      header: "SUPPLIER NAME",
      cell: (info) => (
        <span className="text-xs font-medium text-neutral-800 dark:text-neutral-200">
          {String(info.getValue())}
        </span>
      ),
    }) as ColumnDef<PoStampingRow, unknown>,
    columnHelper.accessor("destination", {
      header: "DESTINATION",
      cell: (info) => (
        <span className="text-[11px] leading-snug text-neutral-600 dark:text-neutral-400">
          {String(info.getValue())}
        </span>
      ),
    }) as ColumnDef<PoStampingRow, unknown>,
    columnHelper.accessor("createdDate", {
      header: "CREATED DATE",
      cell: (info) => (
        <span className="font-mono text-xs text-neutral-600 dark:text-neutral-400">
          {String(info.getValue())}
        </span>
      ),
    }) as ColumnDef<PoStampingRow, unknown>,
    columnHelper.accessor("modifiedDate", {
      header: "MODIFIED DATE",
      cell: (info) => (
        <span className="font-mono text-xs text-neutral-600 dark:text-neutral-400">
          {String(info.getValue())}
        </span>
      ),
    }) as ColumnDef<PoStampingRow, unknown>,
    columnHelper.accessor("status", {
      header: "STATUS",
      cell: (info) => {
        const status = info.getValue() as PoStampingStatus;
        return <span className={`text-xs ${STATUS_BADGE_CLASS[status]}`}>{status}</span>;
      },
    }) as ColumnDef<PoStampingRow, unknown>,
    columnHelper.display({
      id: "action",
      header: "ACTION",
      cell: ({ row }) => {
        const isSelected = row.original.id === selectedPoId;
        return (
          <button
            type="button"
            onClick={() => onSelectPo(row.original)}
            className={`rounded px-2 py-1 text-xs font-medium transition ${
              isSelected
                ? "bg-blue-600 text-white"
                : "border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            }`}
          >
            {isSelected ? "Selected" : "Detail"}
          </button>
        );
      },
    }),
  ];
}

interface TableRowProps {
  row: Row<PoStampingRow>;
  rowData: PoStampingRow;
  isSelected: boolean;
  onRowCommit: () => void;
}

function BrokenTableRow({ row, isSelected, onRowCommit }: TableRowProps) {
  onRowCommit();
  return (
    <tr
      className={`border-b border-neutral-200 dark:border-neutral-800 transition-colors ${
        isSelected
          ? "bg-blue-50/70 dark:bg-blue-950/30"
          : "hover:bg-neutral-50 dark:hover:bg-neutral-900/40"
      }`}
    >
      {row.getVisibleCells().map((cell) => (
        <td key={cell.id} className="px-3 py-2 align-top">
          {flexRender(cell.column.columnDef.cell, cell.getContext())}
        </td>
      ))}
    </tr>
  );
}

const OptimizedTableRow = React.memo(
  function OptimizedTableRow({ row, isSelected, onRowCommit }: TableRowProps) {
    onRowCommit();
    return (
      <tr
        className={`border-b border-neutral-200 dark:border-neutral-800 transition-colors ${
          isSelected
            ? "bg-blue-50/70 dark:bg-blue-950/30"
            : "hover:bg-neutral-50 dark:hover:bg-neutral-900/40"
        }`}
      >
        {row.getVisibleCells().map((cell) => (
          <td key={cell.id} className="px-3 py-2 align-top">
            {flexRender(cell.column.columnDef.cell, cell.getContext())}
          </td>
        ))}
      </tr>
    );
  },
  (prev, next) =>
    prev.rowData === next.rowData &&
    prev.isSelected === next.isSelected &&
    prev.onRowCommit === next.onRowCommit
);

interface PoTableProps {
  data: PoStampingRow[];
  selectedPoId: number | null;
  onSelectPo: (row: PoStampingRow) => void;
  onRowCommit: () => void;
}

function BrokenPoTable({
  data,
  selectedPoId,
  onSelectPo,
  onRowCommit,
}: PoTableProps) {
  // ANTI-PATTERN: columns recreated inline every render -> unstable reference
  const columns = buildPoColumns(onSelectPo, selectedPoId);

  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2.5 bg-neutral-50 dark:bg-neutral-900/60 border-b border-neutral-200 dark:border-neutral-800">
        <span className="text-xs font-semibold uppercase tracking-wider text-neutral-600 dark:text-neutral-300">
          PO Stamping Table ({data.length} rows)
        </span>
        <RenderCounter label="TableShell" />
      </div>
      <div className="max-h-[420px] overflow-auto">
        <table className="w-full text-left border-collapse">
          <thead className="sticky top-0 z-10 bg-neutral-100 dark:bg-neutral-900 text-[11px] font-semibold uppercase text-neutral-600 dark:text-neutral-300 border-b border-neutral-200 dark:border-neutral-800">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((header) => (
                  <th key={header.id} className="px-3 py-2.5 whitespace-nowrap">
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext()
                        )}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <BrokenTableRow
                key={row.original.id}
                row={row}
                rowData={row.original}
                isSelected={row.original.id === selectedPoId}
                onRowCommit={onRowCommit}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const OptimizedPoTable = React.memo(function OptimizedPoTable({
  data,
  selectedPoId,
  onSelectPo,
  onRowCommit,
}: PoTableProps) {
  // OPTIMIZED: stable column definition across renders; selection only updates clicked row
  const columns = useMemo(
    () =>
      buildPoColumns(onSelectPo, selectedPoId),
    [onSelectPo, selectedPoId]
  );

  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2.5 bg-neutral-50 dark:bg-neutral-900/60 border-b border-neutral-200 dark:border-neutral-800">
        <span className="text-xs font-semibold uppercase tracking-wider text-neutral-600 dark:text-neutral-300">
          PO Stamping Table ({data.length} rows)
        </span>
        <RenderCounter label="TableShell" />
      </div>
      <div className="max-h-[420px] overflow-auto">
        <table className="w-full text-left border-collapse">
          <thead className="sticky top-0 z-10 bg-neutral-100 dark:bg-neutral-900 text-[11px] font-semibold uppercase text-neutral-600 dark:text-neutral-300 border-b border-neutral-200 dark:border-neutral-800">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((header) => (
                  <th key={header.id} className="px-3 py-2.5 whitespace-nowrap">
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext()
                        )}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <OptimizedTableRow
                key={row.original.id}
                row={row}
                rowData={row.original}
                isSelected={row.original.id === selectedPoId}
                onRowCommit={onRowCommit}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
});

export function TableRerenderLab() {
  const [mode, setMode] = useState<LabMode>("broken");
  const [searchQuery, setSearchQuery] = useState("");
  const [supplierFilter, setSupplierFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [appliedSupplier, setAppliedSupplier] = useState("");
  const [appliedStatus, setAppliedStatus] = useState("");
  const [selectedPo, setSelectedPo] = useState<PoStampingRow | null>(null);
  const [parentTick, setParentTick] = useState(0);
  const [isBurstRunning, setIsBurstRunning] = useState(false);

  const rowCommitCountRef = useRef(0);
  const [displayRowCommits, setDisplayRowCommits] = useState(0);
  const [metrics, setMetrics] = useState<MetricsSnapshot>({
    lastActionLabel: "Initial Mount",
    lastActionDurationMs: 0,
    lastRowCommitsDelta: 0,
    burstAvgMsPerStep: null,
    burstTotalMs: null,
    burstTotalRowCommits: null,
  });

  const actionStartRef = useRef<number | null>(null);
  const actionLabelRef = useRef<string>("Initial Mount");
  const commitsBeforeActionRef = useRef<number>(0);

  const onRowCommit = useCallback(() => {
    rowCommitCountRef.current += 1;
  }, []);

  // Measure commit duration after each tracked action
  useEffect(() => {
    setDisplayRowCommits(rowCommitCountRef.current);
    if (actionStartRef.current !== null) {
      const duration = Math.max(
        0,
        Number((performance.now() - actionStartRef.current).toFixed(2))
      );
      const delta = rowCommitCountRef.current - commitsBeforeActionRef.current;
      const label = actionLabelRef.current;
      actionStartRef.current = null;
      setMetrics((prev) => ({
        ...prev,
        lastActionLabel: label,
        lastActionDurationMs: duration,
        lastRowCommitsDelta: delta,
      }));
    }
  }, [
    mode,
    searchQuery,
    appliedSupplier,
    appliedStatus,
    selectedPo,
    parentTick,
  ]);

  const beginMeasure = (label: string) => {
    actionLabelRef.current = label;
    commitsBeforeActionRef.current = rowCommitCountRef.current;
    actionStartRef.current = performance.now();
  };

  // Filtered dataset: identical business logic in both modes
  const computeFilteredRows = () => {
    const q = searchQuery.trim().toLowerCase();
    return PO_STAMPING_DATASET.filter((row) => {
      if (appliedSupplier && row.supplierName !== appliedSupplier) {
        return false;
      }
      if (appliedStatus && row.status !== appliedStatus) {
        return false;
      }
      if (!q) return true;
      return (
        row.poNumber.toLowerCase().includes(q) ||
        row.supplierCode.toLowerCase().includes(q) ||
        row.supplierName.toLowerCase().includes(q) ||
        row.destination.toLowerCase().includes(q) ||
        row.status.toLowerCase().includes(q)
      );
    });
  };

  const memoizedFilteredRows = useMemo(computeFilteredRows, [
    searchQuery,
    appliedSupplier,
    appliedStatus,
  ]);

  // Broken mode passes a fresh array reference every render; Optimized passes memoized array
  const tableData =
    mode === "broken" ? computeFilteredRows() : memoizedFilteredRows;

  // Broken mode creates an inline callback; Optimized uses useCallback
  const memoizedSelectPo = useCallback((row: PoStampingRow) => {
    beginMeasure(`Select PO ${row.poNumber}`);
    setSelectedPo(row);
  }, []);

  const handleSelectPo =
    mode === "broken"
      ? (row: PoStampingRow) => {
          beginMeasure(`Select PO ${row.poNumber}`);
          setSelectedPo(row);
        }
      : memoizedSelectPo;

  const { snapshots, recordSnapshot, clearSnapshots } =
    useLabComparison("exp-02");

  const getCurrentMetrics = (): LabMetricItem[] => [
    {
      label: "Total Row Commits",
      value: rowCommitCountRef.current.toLocaleString(),
      numericValue: rowCommitCountRef.current,
    },
    {
      label: "Last Duration",
      value: metrics.lastActionDurationMs,
      numericValue: metrics.lastActionDurationMs,
      unit: "ms",
    },
    {
      label: "Last Row Delta",
      value: `+${metrics.lastRowCommitsDelta}`,
      numericValue: metrics.lastRowCommitsDelta,
      unit: "rows",
    },
  ];

  const handleSwitchMode = (nextMode: LabMode) => {
    if (nextMode !== mode && rowCommitCountRef.current > 0) {
      recordSnapshot(mode, getCurrentMetrics());
    }
    rowCommitCountRef.current = 0;
    setSearchQuery("");
    setSupplierFilter("");
    setStatusFilter("");
    setAppliedSupplier("");
    setAppliedStatus("");
    setSelectedPo(null);
    setParentTick(0);
    setMetrics({
      lastActionLabel: `Switched to ${nextMode.toUpperCase()}`,
      lastActionDurationMs: 0,
      lastRowCommitsDelta: 0,
      burstAvgMsPerStep: null,
      burstTotalMs: null,
      burstTotalRowCommits: null,
    });
    setMode(nextMode);
  };

  const handleParentTick = () => {
    beginMeasure("Parent UI Tick (+1)");
    setParentTick((t) => t + 1);
  };

  const handleApplyFilter = () => {
    beginMeasure("Apply Filter (Show)");
    setAppliedSupplier(supplierFilter);
    setAppliedStatus(statusFilter);
  };

  const handleResetFilter = () => {
    beginMeasure("Reset Filter");
    setSupplierFilter("");
    setStatusFilter("");
    setAppliedSupplier("");
    setAppliedStatus("");
    setSearchQuery("");
  };

  const handleRun10StepBurst = async () => {
    if (isBurstRunning) return;
    setIsBurstRunning(true);

    // 10 deterministic steps combining realistic typing & parent notification ticks
    const steps: Array<{ type: "search" | "tick"; value?: string }> = [
      { type: "search", value: "M" },
      { type: "tick" },
      { type: "search", value: "ME" },
      { type: "tick" },
      { type: "search", value: "MEK" },
      { type: "tick" },
      { type: "search", value: "MEKA" },
      { type: "tick" },
      { type: "search", value: "MEKAR" },
      { type: "tick" },
    ];

    const startCommits = rowCommitCountRef.current;
    const startTime = performance.now();

    for (const step of steps) {
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          if (step.type === "search") {
            setSearchQuery(step.value ?? "");
          } else {
            setParentTick((t) => t + 1);
          }
          requestAnimationFrame(() => resolve());
        });
      });
    }

    const totalMs = Number((performance.now() - startTime).toFixed(2));
    const totalCommits = rowCommitCountRef.current - startCommits;

    setMetrics((prev) => ({
      ...prev,
      lastActionLabel: "10-Step Search + Tick Burst",
      lastActionDurationMs: totalMs,
      lastRowCommitsDelta: totalCommits,
      burstTotalMs: totalMs,
      burstAvgMsPerStep: Number((totalMs / steps.length).toFixed(2)),
      burstTotalRowCommits: totalCommits,
    }));
    setIsBurstRunning(false);
  };

  return (
    <div className="space-y-5">
      <LabModeToggle
        mode={mode}
        onChange={handleSwitchMode}
        brokenHint="Inline columns, data, dan handler tanpa memoization membuat seluruh 600 baris tabel ikut re-render setiap ada interaksi."
        optimizedHint="useMemo + useCallback + React.memo menjaga referensi stabil sehingga hanya baris yang berubah yang ikut commit."
        rightSlot={<RenderCounter label="ParentPage" />}
      />

      <LabChecklist
        steps={[
          "Di Broken Mode, klik 1 baris PO atau tekan tombol Burst 10x.",
          "Lihat Total Row Commits dan Last Action Duration yang melonjak ribuan render.",
          "Pindah ke Optimized Mode, ulangi aksi yang sama, lalu bandingkan angkanya.",
        ]}
        targetNote="Di Optimized Mode, memilih 1 baris atau memicu Parent UI Tick tidak me-render ulang semua 600 baris."
      />

      <LabComparisonStrip
        mode={mode}
        snapshots={snapshots}
        onRecordCurrent={() => recordSnapshot(mode, getCurrentMetrics())}
        onClear={clearSnapshots}
      />

      {/* Telemetry Strip */}
      <section className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 p-3 bg-white dark:bg-neutral-950">
          <div className="text-[11px] text-neutral-500">Active Mode</div>
          <div
            className={`text-sm font-bold mt-0.5 ${
              mode === "broken" ? "text-red-600" : "text-emerald-600"
            }`}
          >
            {mode === "broken" ? "BROKEN (Inline Refs)" : "OPTIMIZED (Memoized)"}
          </div>
          <div className="mt-1.5">
            <RenderCounter label="ParentPage" />
          </div>
        </div>

        <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 p-3 bg-white dark:bg-neutral-950">
          <div className="text-[11px] text-neutral-500">Total Row Commits</div>
          <div className="text-lg font-mono font-bold mt-0.5">
            {displayRowCommits.toLocaleString()}x
          </div>
          <div className="text-[11px] text-neutral-500">
            Last delta: +{metrics.lastRowCommitsDelta} rows
          </div>
        </div>

        <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 p-3 bg-white dark:bg-neutral-950">
          <div className="text-[11px] text-neutral-500">Last Action Duration</div>
          <div className="text-lg font-mono font-bold mt-0.5">
            {metrics.lastActionDurationMs} ms
          </div>
          <div className="text-[11px] text-neutral-500 truncate">
            {metrics.lastActionLabel}
          </div>
        </div>

        <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 p-3 bg-white dark:bg-neutral-950">
          <div className="text-[11px] text-neutral-500">10-Step Burst Total</div>
          <div className="text-lg font-mono font-bold mt-0.5">
            {metrics.burstTotalMs !== null ? `${metrics.burstTotalMs} ms` : "—"}
          </div>
          <div className="text-[11px] text-neutral-500">
            {metrics.burstAvgMsPerStep !== null
              ? `Avg ${metrics.burstAvgMsPerStep} ms/step`
              : "Click Burst to measure"}
          </div>
        </div>

        <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 p-3 bg-white dark:bg-neutral-950">
          <div className="text-[11px] text-neutral-500">Burst Row Commits</div>
          <div className="text-lg font-mono font-bold mt-0.5">
            {metrics.burstTotalRowCommits !== null
              ? `${metrics.burstTotalRowCommits.toLocaleString()}x`
              : "—"}
          </div>
          <div className="text-[11px] text-neutral-500">
            Parent UI Tick: {parentTick}
          </div>
        </div>
      </section>

      {/* MKM-like Filter & Action Controls */}
      <section className="rounded-lg border border-neutral-200 dark:border-neutral-800 p-4 space-y-3 bg-white dark:bg-neutral-950">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-1">
              Supplier Name
            </label>
            <select
              value={supplierFilter}
              onChange={(e) => setSupplierFilter(e.target.value)}
              className="w-full rounded-md border border-neutral-300 dark:border-neutral-700 bg-transparent px-2.5 py-1.5 text-xs"
            >
              <option value="">All Suppliers</option>
              {PO_SUPPLIER_OPTIONS.map((sup) => (
                <option key={sup} value={sup}>
                  {sup}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-1">
              Status
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-md border border-neutral-300 dark:border-neutral-700 bg-transparent px-2.5 py-1.5 text-xs"
            >
              <option value="">All Status</option>
              {PO_STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-300 mb-1">
              Search
            </label>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                beginMeasure(`Search "${e.target.value}"`);
                setSearchQuery(e.target.value);
              }}
              placeholder="Search PO / Supplier / Status..."
              className="w-full rounded-md border border-neutral-300 dark:border-neutral-700 bg-transparent px-2.5 py-1.5 text-xs"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleApplyFilter}
              className="rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 px-3 py-1.5 text-xs font-semibold hover:opacity-90"
            >
              Show
            </button>
            <button
              type="button"
              onClick={handleResetFilter}
              className="rounded-md border border-neutral-300 dark:border-neutral-700 px-3 py-1.5 text-xs font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={handleParentTick}
              className="rounded-md border border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-300 px-3 py-1.5 text-xs font-semibold hover:bg-amber-500/20"
            >
              Parent UI Tick (+1)
            </button>
            <button
              type="button"
              onClick={handleRun10StepBurst}
              disabled={isBurstRunning}
              className="rounded-md bg-blue-600 text-white px-3 py-1.5 text-xs font-semibold hover:bg-blue-700 disabled:opacity-50"
            >
              {isBurstRunning ? "Running Burst..." : "Simulate 10-Step Burst"}
            </button>
          </div>
        </div>
      </section>

      {/* Main Content: Table + Selected PO Detail Drawer */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 items-start">
        <div className={selectedPo ? "lg:col-span-3" : "lg:col-span-4"}>
          {mode === "broken" ? (
            <BrokenPoTable
              data={tableData}
              selectedPoId={selectedPo?.id ?? null}
              onSelectPo={handleSelectPo}
              onRowCommit={onRowCommit}
            />
          ) : (
            <OptimizedPoTable
              data={tableData}
              selectedPoId={selectedPo?.id ?? null}
              onSelectPo={handleSelectPo}
              onRowCommit={onRowCommit}
            />
          )}
        </div>

        {selectedPo && (
          <aside className="rounded-lg border border-neutral-200 dark:border-neutral-800 p-4 bg-white dark:bg-neutral-950 space-y-2.5 text-xs">
            <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-2">
              <span className="font-bold text-sm">PO Detail</span>
              <button
                type="button"
                onClick={() => {
                  beginMeasure("Close PO Detail");
                  setSelectedPo(null);
                }}
                className="text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
              >
                Close ✕
              </button>
            </div>
            <div>
              <span className="text-neutral-500">PO Number:</span>{" "}
              <span className="font-mono font-semibold">{selectedPo.poNumber}</span>
            </div>
            <div>
              <span className="text-neutral-500">Supplier:</span>{" "}
              <span className="font-medium">
                {selectedPo.supplierCode} — {selectedPo.supplierName}
              </span>
            </div>
            <div>
              <span className="text-neutral-500">Destination:</span>{" "}
              <span>{selectedPo.destination}</span>
            </div>
            <div>
              <span className="text-neutral-500">Status:</span>{" "}
              <span className={STATUS_BADGE_CLASS[selectedPo.status]}>
                {selectedPo.status}
              </span>
            </div>
            <div>
              <span className="text-neutral-500">Total Line Items:</span>{" "}
              <span className="font-mono">{selectedPo.totalItems}</span>
            </div>
          </aside>
        )}
      </div>

      <LabDetailsAccordion title="Catatan Teknis: Referential Stability di @tanstack/react-table">
        <ul className="list-disc space-y-1.5 pl-4">
          <li>
            <strong>Broken:</strong> Array <code>columns</code>, data hasil
            filter, dan callback <code>onSelectPo</code> dibuat ulang di setiap
            render, membatalkan <code>React.memo</code> di level row.
          </li>
          <li>
            <strong>Optimized:</strong> Bungkus <code>columns</code> &amp;{" "}
            <code>filteredData</code> dengan <code>useMemo</code>, handler dengan{" "}
            <code>useCallback</code>, dan komponen baris dengan{" "}
            <code>React.memo</code>.
          </li>
        </ul>
      </LabDetailsAccordion>
    </div>
  );
}
