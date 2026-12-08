import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { Provider, atom, useAtom, useAtomValue, useSetAtom } from "jotai";
import {
  Button,
  ConfigProvider,
  Input,
  Select,
  Space,
  Tag,
  theme,
} from "antd";
import { RenderCounter } from "@/components/RenderCounter";
import { LabChecklist } from "@/components/lab/LabChecklist";
import {
  LabComparisonStrip,
  readRenderCounters,
  useLabComparison,
  type LabMetricItem,
} from "@/components/lab/LabComparisonStrip";
import { LabDetailsAccordion } from "@/components/lab/LabDetailsAccordion";
import { LabModeToggle } from "@/components/lab/LabModeToggle";
import {
  activeTabAtom,
  areAllFilteredSelectedAtom,
  checkedSetAtom,
  clearSelectionAtom,
  filteredRowsAtom,
  searchQueryAtom,
  selectedCountAtom,
  statusFilterAtom,
  summaryMetricsAtom,
  toggleRowCheckAtom,
  toggleSelectAllFilteredAtom,
} from "./atoms";
import {
  computeSummaryMetrics,
  DELIVERY_ROWS,
  DELIVERY_TABS,
  DeliveryOrderRow,
  DeliveryStatus,
  DeliverySummaryMetrics,
  DeliveryTab,
  filterDeliveryRows,
} from "./data";

export type ExperimentMode = "broken" | "optimized";

// Lightweight external store so row render telemetry never causes parent/row re-renders.
let totalRowRenders = 0;
let notifyRafId: number | null = null;
const rowRenderListeners = new Set<() => void>();

function notifyRowRenderListeners() {
  notifyRafId = null;
  rowRenderListeners.forEach((listener) => listener());
}

function recordRowRender() {
  if (typeof window === "undefined") return;
  totalRowRenders += 1;
  if (notifyRafId === null) {
    notifyRafId = window.requestAnimationFrame(notifyRowRenderListeners);
  }
}

function resetRowRenderTelemetry() {
  totalRowRenders = 0;
  if (typeof window !== "undefined" && notifyRafId !== null) {
    window.cancelAnimationFrame(notifyRafId);
    notifyRafId = null;
  }
  rowRenderListeners.forEach((listener) => listener());
}

function subscribeRowRenderTelemetry(listener: () => void) {
  rowRenderListeners.add(listener);
  return () => {
    rowRenderListeners.delete(listener);
  };
}

function getRowRenderSnapshot() {
  return totalRowRenders;
}

function getRowRenderServerSnapshot() {
  return 0;
}

function RowRenderBadge() {
  const count = useSyncExternalStore(
    subscribeRowRenderTelemetry,
    getRowRenderSnapshot,
    getRowRenderServerSnapshot,
  );

  return (
    <span
      data-testid="total-row-renders"
      className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/40 bg-rose-500/10 px-2.5 py-0.5 font-mono text-xs text-rose-300"
    >
      <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
      <span>Total Row Renders:</span>
      <strong className="font-semibold">{count}x</strong>
    </span>
  );
}

function StatusTag({ status }: { status: DeliveryStatus }) {
  const color =
    status === "Completed"
      ? "green"
      : status === "Partial"
        ? "gold"
        : "volcano";
  return <Tag color={color}>{status}</Tag>;
}

// ============================================================================
// BROKEN MODE (Top-level useState + prop drilling + O(n) checkedList.includes)
// ============================================================================

function BrokenTabBar({
  activeTab,
  onChangeTab,
}: {
  activeTab: DeliveryTab;
  onChangeTab: (tab: DeliveryTab) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-900/70 px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        {DELIVERY_TABS.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => onChangeTab(tab.key)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                isActive
                  ? "bg-sky-600 text-white"
                  : "bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      <RenderCounter label="TabBar" />
    </div>
  );
}

function BrokenFilterPanel({
  searchQuery,
  statusFilter,
  onSearchChange,
  onStatusChange,
}: {
  searchQuery: string;
  statusFilter: "ALL" | DeliveryStatus;
  onSearchChange: (val: string) => void;
  onStatusChange: (val: "ALL" | DeliveryStatus) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-900/70 px-4 py-3">
      <div className="flex flex-wrap items-center gap-3">
        <Input
          placeholder="Cari PO / Delivery No / Vendor..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          style={{ width: 260 }}
          allowClear
        />
        <Select<"ALL" | DeliveryStatus>
          value={statusFilter}
          onChange={onStatusChange}
          style={{ width: 160 }}
          options={[
            { value: "ALL", label: "All Status" },
            { value: "Pending", label: "Pending" },
            { value: "Partial", label: "Partial" },
            { value: "Completed", label: "Completed" },
          ]}
        />
      </div>
      <RenderCounter label="FilterPanel" />
    </div>
  );
}

function BrokenSummaryMetricsBar({
  metrics,
}: {
  metrics: DeliverySummaryMetrics;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-900/70 px-4 py-3">
      <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-300">
        <span>
          Rows: <strong className="text-zinc-100">{metrics.totalRows}</strong>
        </span>
        <span>
          Total Qty:{" "}
          <strong className="text-zinc-100">
            {metrics.totalQty.toLocaleString("en-US")}
          </strong>
        </span>
        <span>
          Pending:{" "}
          <strong className="text-amber-300">{metrics.pendingCount}</strong>
        </span>
        <span>
          Partial:{" "}
          <strong className="text-sky-300">{metrics.partialCount}</strong>
        </span>
        <span>
          Completed:{" "}
          <strong className="text-emerald-300">{metrics.completedCount}</strong>
        </span>
      </div>
      <RenderCounter label="SummaryMetricsBar" />
    </div>
  );
}

function BrokenSelectionActionBar({
  selectedCount,
  onClear,
}: {
  selectedCount: number;
  onClear: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-900/70 px-4 py-2.5">
      <div className="flex items-center gap-3 text-xs">
        <span className="text-zinc-300">
          Selected Deliveries:{" "}
          <strong className="text-sky-400">{selectedCount}</strong>
        </span>
        <Button size="small" disabled={selectedCount === 0} onClick={onClear}>
          Clear Selection
        </Button>
      </div>
      <RenderCounter label="SelectionActionBar" />
    </div>
  );
}

function BrokenRow({
  row,
  isChecked,
  onToggle,
}: {
  row: DeliveryOrderRow;
  isChecked: boolean;
  onToggle: () => void;
}) {
  recordRowRender();

  return (
    <tr
      className={`border-b border-zinc-800/80 text-xs transition-colors ${
        isChecked ? "bg-sky-950/40" : "hover:bg-zinc-900/60"
      }`}
    >
      <td className="px-3 py-2 text-center">
        <input
          type="checkbox"
          aria-label={`Select ${row.id}`}
          checked={isChecked}
          onChange={onToggle}
          className="h-3.5 w-3.5 cursor-pointer accent-sky-500"
        />
      </td>
      <td className="px-3 py-2 font-mono text-zinc-200">{row.deliveryNo}</td>
      <td className="px-3 py-2 font-mono text-zinc-300">{row.poNumber}</td>
      <td className="px-3 py-2 text-zinc-300">{row.vendor}</td>
      <td className="px-3 py-2 text-zinc-400">{row.plant}</td>
      <td className="px-3 py-2 text-right font-mono text-zinc-200">
        {row.qty}
      </td>
      <td className="px-3 py-2 font-mono text-zinc-400">{row.dtsDate}</td>
      <td className="px-3 py-2">
        <StatusTag status={row.status} />
      </td>
    </tr>
  );
}

function BrokenContainer({
  simTriggerRef,
}: {
  simTriggerRef: React.MutableRefObject<{
    toggleFirstRow: () => void;
    switchToPendingTab: () => void;
  } | null>;
}) {
  const [activeTab, setActiveTab] = useState<DeliveryTab>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | DeliveryStatus>(
    "ALL",
  );
  const [checkedList, setCheckedList] = useState<string[]>([]);

  const filteredRows = filterDeliveryRows(
    DELIVERY_ROWS,
    activeTab,
    searchQuery,
    statusFilter,
  );
  const summaryMetrics = computeSummaryMetrics(filteredRows);

  const toggleRow = (id: string) => {
    setCheckedList((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const allFilteredSelected =
    filteredRows.length > 0 &&
    filteredRows.every((row) => checkedList.includes(row.id));

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      const filteredSet = new Set(filteredRows.map((r) => r.id));
      setCheckedList((prev) => prev.filter((id) => !filteredSet.has(id)));
    } else {
      setCheckedList((prev) => {
        const next = new Set(prev);
        filteredRows.forEach((r) => next.add(r.id));
        return Array.from(next);
      });
    }
  };

  simTriggerRef.current = {
    toggleFirstRow: () => toggleRow(DELIVERY_ROWS[0].id),
    switchToPendingTab: () => setActiveTab("pending"),
  };

  return (
    <div className="space-y-3 rounded-xl border border-rose-500/30 bg-zinc-950/80 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-3">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-rose-400">
            Broken Mode — Top-Level useState + Array.includes O(n)
          </span>
          <p className="text-xs text-zinc-400">
            Setiap perubahan checkbox memicu re-render seluruh container, panel,
            dan 200 baris tabel.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <RenderCounter label="ContainerRoot" />
          <RowRenderBadge />
        </div>
      </div>

      <BrokenTabBar activeTab={activeTab} onChangeTab={setActiveTab} />
      <BrokenFilterPanel
        searchQuery={searchQuery}
        statusFilter={statusFilter}
        onSearchChange={setSearchQuery}
        onStatusChange={setStatusFilter}
      />
      <BrokenSummaryMetricsBar metrics={summaryMetrics} />
      <BrokenSelectionActionBar
        selectedCount={checkedList.length}
        onClear={() => setCheckedList([])}
      />

      <div className="max-h-[420px] overflow-auto rounded-lg border border-zinc-800">
        <table className="w-full border-collapse text-left">
          <thead className="sticky top-0 z-10 bg-zinc-900 text-[11px] uppercase tracking-wider text-zinc-400">
            <tr>
              <th className="w-10 px-3 py-2.5 text-center">
                <input
                  type="checkbox"
                  aria-label="Select all filtered rows"
                  checked={allFilteredSelected}
                  onChange={toggleSelectAll}
                  className="h-3.5 w-3.5 cursor-pointer accent-sky-500"
                />
              </th>
              <th className="px-3 py-2.5">Delivery No</th>
              <th className="px-3 py-2.5">PO Number</th>
              <th className="px-3 py-2.5">Vendor</th>
              <th className="px-3 py-2.5">Plant</th>
              <th className="px-3 py-2.5 text-right">Qty</th>
              <th className="px-3 py-2.5">DTS Date</th>
              <th className="px-3 py-2.5">Status</th>
            </tr>
          </thead>
          <tbody>
            {filteredRows.map((row) => (
              <BrokenRow
                key={row.id}
                row={row}
                isChecked={checkedList.includes(row.id)}
                onToggle={() => toggleRow(row.id)}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ============================================================================
// OPTIMIZED MODE (Jotai Atomic State + Derived Per-Row Atom + Set O(1))
// ============================================================================

function OptimizedTabBar() {
  const [activeTab, setActiveTab] = useAtom(activeTabAtom);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-900/70 px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        {DELIVERY_TABS.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                isActive
                  ? "bg-emerald-600 text-white"
                  : "bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      <RenderCounter label="TabBar" />
    </div>
  );
}

function OptimizedFilterPanel() {
  const [searchQuery, setSearchQuery] = useAtom(searchQueryAtom);
  const [statusFilter, setStatusFilter] = useAtom(statusFilterAtom);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-900/70 px-4 py-3">
      <div className="flex flex-wrap items-center gap-3">
        <Input
          placeholder="Cari PO / Delivery No / Vendor..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={{ width: 260 }}
          allowClear
        />
        <Select<"ALL" | DeliveryStatus>
          value={statusFilter}
          onChange={setStatusFilter}
          style={{ width: 160 }}
          options={[
            { value: "ALL", label: "All Status" },
            { value: "Pending", label: "Pending" },
            { value: "Partial", label: "Partial" },
            { value: "Completed", label: "Completed" },
          ]}
        />
      </div>
      <RenderCounter label="FilterPanel" />
    </div>
  );
}

function OptimizedSummaryMetricsBar() {
  const metrics = useAtomValue(summaryMetricsAtom);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-900/70 px-4 py-3">
      <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-300">
        <span>
          Rows: <strong className="text-zinc-100">{metrics.totalRows}</strong>
        </span>
        <span>
          Total Qty:{" "}
          <strong className="text-zinc-100">
            {metrics.totalQty.toLocaleString("en-US")}
          </strong>
        </span>
        <span>
          Pending:{" "}
          <strong className="text-amber-300">{metrics.pendingCount}</strong>
        </span>
        <span>
          Partial:{" "}
          <strong className="text-sky-300">{metrics.partialCount}</strong>
        </span>
        <span>
          Completed:{" "}
          <strong className="text-emerald-300">{metrics.completedCount}</strong>
        </span>
      </div>
      <RenderCounter label="SummaryMetricsBar" />
    </div>
  );
}

function OptimizedSelectionActionBar() {
  const selectedCount = useAtomValue(selectedCountAtom);
  const clearSelection = useSetAtom(clearSelectionAtom);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-900/70 px-4 py-2.5">
      <div className="flex items-center gap-3 text-xs">
        <span className="text-zinc-300">
          Selected Deliveries:{" "}
          <strong className="text-emerald-400">{selectedCount}</strong>
        </span>
        <Button
          size="small"
          disabled={selectedCount === 0}
          onClick={() => clearSelection()}
        >
          Clear Selection
        </Button>
      </div>
      <RenderCounter label="SelectionActionBar" />
    </div>
  );
}

function OptimizedSelectAllHeaderCheckbox() {
  const allFilteredSelected = useAtomValue(areAllFilteredSelectedAtom);
  const toggleSelectAll = useSetAtom(toggleSelectAllFilteredAtom);

  return (
    <input
      type="checkbox"
      aria-label="Select all filtered rows"
      checked={allFilteredSelected}
      onChange={() => toggleSelectAll()}
      className="h-3.5 w-3.5 cursor-pointer accent-emerald-500"
    />
  );
}

const MemoizedOptimizedRow = React.memo(function OptimizedRow({
  row,
}: {
  row: DeliveryOrderRow;
}) {
  // Stable per-row derived atom: re-renders ONLY when this row's boolean changes.
  const isCheckedAtom = useMemo(
    () => atom((get) => get(checkedSetAtom).has(row.id)),
    [row.id],
  );
  const isChecked = useAtomValue(isCheckedAtom);
  const toggleRow = useSetAtom(toggleRowCheckAtom);

  recordRowRender();

  return (
    <tr
      className={`border-b border-zinc-800/80 text-xs transition-colors ${
        isChecked ? "bg-emerald-950/40" : "hover:bg-zinc-900/60"
      }`}
    >
      <td className="px-3 py-2 text-center">
        <input
          type="checkbox"
          aria-label={`Select ${row.id}`}
          checked={isChecked}
          onChange={() => toggleRow(row.id)}
          className="h-3.5 w-3.5 cursor-pointer accent-emerald-500"
        />
      </td>
      <td className="px-3 py-2 font-mono text-zinc-200">{row.deliveryNo}</td>
      <td className="px-3 py-2 font-mono text-zinc-300">{row.poNumber}</td>
      <td className="px-3 py-2 text-zinc-300">{row.vendor}</td>
      <td className="px-3 py-2 text-zinc-400">{row.plant}</td>
      <td className="px-3 py-2 text-right font-mono text-zinc-200">
        {row.qty}
      </td>
      <td className="px-3 py-2 font-mono text-zinc-400">{row.dtsDate}</td>
      <td className="px-3 py-2">
        <StatusTag status={row.status} />
      </td>
    </tr>
  );
});

function OptimizedTableBody() {
  const filteredRows = useAtomValue(filteredRowsAtom);

  return (
    <tbody>
      {filteredRows.map((row) => (
        <MemoizedOptimizedRow key={row.id} row={row} />
      ))}
    </tbody>
  );
}

function OptimizedSimulationBridge({
  simTriggerRef,
}: {
  simTriggerRef: React.MutableRefObject<{
    toggleFirstRow: () => void;
    switchToPendingTab: () => void;
  } | null>;
}) {
  const toggleRow = useSetAtom(toggleRowCheckAtom);
  const setActiveTab = useSetAtom(activeTabAtom);

  simTriggerRef.current = {
    toggleFirstRow: () => toggleRow(DELIVERY_ROWS[0].id),
    switchToPendingTab: () => setActiveTab("pending"),
  };

  return null;
}

function OptimizedContainer({
  simTriggerRef,
}: {
  simTriggerRef: React.MutableRefObject<{
    toggleFirstRow: () => void;
    switchToPendingTab: () => void;
  } | null>;
}) {
  return (
    <Provider>
      <OptimizedSimulationBridge simTriggerRef={simTriggerRef} />
      <div className="space-y-3 rounded-xl border border-emerald-500/30 bg-zinc-950/80 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-3">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              Optimized Mode — Jotai Atomic State + Derived Per-Row + Set O(1)
            </span>
            <p className="text-xs text-zinc-400">
              Setiap komponen hanya subscribe ke atom yang dibacanya; centang 1
              checkbox hanya me-render 1 baris terkait.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <RenderCounter label="ContainerRoot" />
            <RowRenderBadge />
          </div>
        </div>

        <OptimizedTabBar />
        <OptimizedFilterPanel />
        <OptimizedSummaryMetricsBar />
        <OptimizedSelectionActionBar />

        <div className="max-h-[420px] overflow-auto rounded-lg border border-zinc-800">
          <table className="w-full border-collapse text-left">
            <thead className="sticky top-0 z-10 bg-zinc-900 text-[11px] uppercase tracking-wider text-zinc-400">
              <tr>
                <th className="w-10 px-3 py-2.5 text-center">
                  <OptimizedSelectAllHeaderCheckbox />
                </th>
                <th className="px-3 py-2.5">Delivery No</th>
                <th className="px-3 py-2.5">PO Number</th>
                <th className="px-3 py-2.5">Vendor</th>
                <th className="px-3 py-2.5">Plant</th>
                <th className="px-3 py-2.5 text-right">Qty</th>
                <th className="px-3 py-2.5">DTS Date</th>
                <th className="px-3 py-2.5">Status</th>
              </tr>
            </thead>
            <OptimizedTableBody />
          </table>
        </div>
      </div>
    </Provider>
  );
}

// ============================================================================
// LAB ENTRYPOINT
// ============================================================================

export function JotaiGranularityLab() {
  const [mode, setMode] = useState<ExperimentMode>("broken");
  const [resetKey, setResetKey] = useState(0);
  const [isDark, setIsDark] = useState(false);
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const { snapshots, recordSnapshot, clearSnapshots } =
    useLabComparison("exp-06");

  const getCurrentMetrics = React.useCallback((): LabMetricItem[] => {
    const rowCommits = getRowRenderSnapshot();
    const counters = readRenderCounters(containerRef.current);
    const rootRenders = counters["ContainerRoot"] ?? 0;
    return [
      {
        label: "Total Row Commits",
        value: `${rowCommits.toLocaleString()}x`,
        numericValue: rowCommits,
      },
      {
        label: "ContainerRoot",
        value: `${rootRenders}x`,
        numericValue: rootRenders,
      },
    ];
  }, []);
  const simTriggerRef = React.useRef<{
    toggleFirstRow: () => void;
    switchToPendingTab: () => void;
  } | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    setIsDark(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setIsDark(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const handleModeSwitch = useCallback(
    (nextMode: ExperimentMode) => {
      if (nextMode !== mode && getRowRenderSnapshot() > 0) {
        recordSnapshot(mode, getCurrentMetrics());
      }
      resetRowRenderTelemetry();
      setMode(nextMode);
      setResetKey((k) => k + 1);
    },
    [getCurrentMetrics, mode, recordSnapshot],
  );

  const handleResetCounters = useCallback(() => {
    resetRowRenderTelemetry();
    setResetKey((k) => k + 1);
  }, []);

  return (
    <ConfigProvider
      theme={{
        algorithm: isDark ? theme.darkAlgorithm : theme.defaultAlgorithm,
        token: {
          colorPrimary: mode === "optimized" ? "#10b981" : "#38bdf8",
        },
      }}
    >
      <div ref={containerRef} className="space-y-4">
        <LabModeToggle
          mode={mode}
          onChange={handleModeSwitch}
          brokenLabel="Broken Mode (Lifted useState)"
          optimizedLabel="Optimized Mode (Jotai Atomic)"
          brokenHint="State checklist disimpan di parent dan dicek via array.includes(id), sehingga centang 1 baris memaksa semua 200 baris ikut re-render."
          optimizedHint="Jotai atomic state + derived per-row atom + Set O(1) membuat centang 1 checkbox hanya me-render 1 baris terkait."
          rightSlot={
            <Space wrap>
              <Button
                size="small"
                onClick={() => simTriggerRef.current?.toggleFirstRow()}
              >
                Simulasi 1: Toggle Baris #1
              </Button>
              <Button
                size="small"
                onClick={() => simTriggerRef.current?.switchToPendingTab()}
              >
                Simulasi 2: Pindah Tab
              </Button>
              <Button size="small" danger onClick={handleResetCounters}>
                Reset Counters
              </Button>
            </Space>
          }
        />

        <LabChecklist
          steps={[
            "Di Broken Mode, klik Simulasi 1: Toggle Baris #1 atau centang 1 checkbox di tabel.",
            "Perhatikan Total Row Commits langsung bertambah 200x hanya untuk 1 centang.",
            "Pindah ke Optimized Mode lalu klik Simulasi 1 lagi untuk melihat perbedaannya.",
          ]}
          targetNote="Di Optimized Mode, toggle 1 checkbox hanya menambah 1 Row Commit (bukan 200) dan ContainerRoot tetap 1x."
        />

        <LabComparisonStrip
          mode={mode}
          snapshots={snapshots}
          onRecordCurrent={() => recordSnapshot(mode, getCurrentMetrics())}
          onClear={clearSnapshots}
        />

        {mode === "broken" ? (
          <BrokenContainer
            key={`broken-${resetKey}`}
            simTriggerRef={simTriggerRef}
          />
        ) : (
          <OptimizedContainer
            key={`optimized-${resetKey}`}
            simTriggerRef={simTriggerRef}
          />
        )}

        <LabDetailsAccordion title="Catatan Teknis: Jotai Derived Per-Row Atom & Set O(1)">
          <ul className="list-disc space-y-1.5 pl-4">
            <li>
              <strong>Broken:</strong> <code>useState</code> di container atas
              mengirim prop baru + <code>checkedList.includes(id)</code> (O(n))
              ke seluruh 200 baris.
            </li>
            <li>
              <strong>Optimized:</strong> Setiap baris membaca derived atom
              boolean-nya sendiri dari <code>Set&lt;string&gt;</code> (O(1))
              sehingga hanya baris yang statusnya berubah yang re-render.
            </li>
          </ul>
        </LabDetailsAccordion>
      </div>
    </ConfigProvider>
  );
}
