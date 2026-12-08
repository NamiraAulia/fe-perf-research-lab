import React, { useState, useSyncExternalStore } from "react";
import {
  QueryClient,
  QueryClientProvider,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { RenderCounter } from "@/components/RenderCounter";
import { LabChecklist } from "@/components/lab/LabChecklist";
import {
  LabComparisonStrip,
  useLabComparison,
  type LabMetricItem,
} from "@/components/lab/LabComparisonStrip";
import { LabDetailsAccordion } from "@/components/lab/LabDetailsAccordion";
import { LabModeToggle } from "@/components/lab/LabModeToggle";
import { ErpTransaction, ErpTransactionStatus } from "@/lib/mockData";
import {
  fetchItemById,
  fetchItems,
  getApiMetricsSnapshot,
  ItemsQueryParams,
  resetApiMetrics,
  subscribeApiMetrics,
  updateItemStatus,
} from "./api";

export type ExperimentMode = "broken" | "optimized";

const PAGE_SIZE = 25;
const STATUS_OPTIONS: Array<ErpTransactionStatus | "all"> = [
  "all",
  "Draft",
  "Pending Approval",
  "Approved",
  "In Transit",
  "Completed",
  "Cancelled",
];

function createBrokenQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 0,
        cacheTime: 5 * 60 * 1000,
        refetchOnWindowFocus: true,
        retry: false,
      },
    },
  });
}

function createOptimizedQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30 * 1000,
        cacheTime: 5 * 60 * 1000,
        refetchOnWindowFocus: false,
        retry: false,
      },
    },
  });
}

interface WorkspaceProps {
  mode: ExperimentMode;
}

function TransactionsWorkspace({ mode }: WorkspaceProps) {
  const queryClient = useQueryClient();
  const [view, setView] = useState<"list" | "detail">("list");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [queryParams, setQueryParams] = useState<ItemsQueryParams>({
    page: 1,
    pageSize: PAGE_SIZE,
    search: "",
    status: "all",
  });

  if (view === "detail" && selectedId) {
    return (
      <TransactionDetailPanel
        itemId={selectedId}
        onBack={() => setView("list")}
        onUpdated={(updated) => {
          if (mode === "optimized") {
            queryClient.setQueryData(["erp-item", updated.id], updated);
            queryClient.invalidateQueries({ queryKey: ["erp-items"] });
          } else {
            queryClient.invalidateQueries();
          }
        }}
      />
    );
  }

  return (
    <TransactionListPanel
      mode={mode}
      queryParams={queryParams}
      onChangeParams={setQueryParams}
      onSelectItem={(id) => {
        setSelectedId(id);
        setView("detail");
      }}
    />
  );
}

interface TransactionListPanelProps {
  mode: ExperimentMode;
  queryParams: ItemsQueryParams;
  onChangeParams: React.Dispatch<React.SetStateAction<ItemsQueryParams>>;
  onSelectItem: (id: string) => void;
}

function TransactionListPanel({
  mode,
  queryParams,
  onChangeParams,
  onSelectItem,
}: TransactionListPanelProps) {
  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["erp-items", queryParams],
    queryFn: () => fetchItems(queryParams),
    keepPreviousData: mode === "optimized",
  });

  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <section className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold">
            ERP / SCM Transactions (1,000 Rows via /api/items)
          </h2>
          <RenderCounter label="TransactionListPanel" />
        </div>
        <div className="flex items-center gap-2 text-xs">
          {isFetching && (
            <span className="rounded bg-blue-500/10 px-2 py-0.5 font-medium text-blue-600 dark:text-blue-400">
              Fetching /api/items (400ms)...
            </span>
          )}
          <span className="text-neutral-500">
            Total: {data?.total ?? "—"} rows
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 mb-4">
        <input
          type="text"
          value={queryParams.search}
          onChange={(e) =>
            onChangeParams((prev) => ({
              ...prev,
              page: 1,
              search: e.target.value,
            }))
          }
          placeholder="Filter PO number, vendor, or category..."
          className="w-full sm:w-72 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-1.5 text-sm"
        />
        <select
          value={queryParams.status}
          onChange={(e) =>
            onChangeParams((prev) => ({
              ...prev,
              page: 1,
              status: e.target.value as ErpTransactionStatus | "all",
            }))
          }
          className="rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-1.5 text-sm"
        >
          {STATUS_OPTIONS.map((status) => (
            <option key={status} value={status}>
              Status: {status}
            </option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <div className="py-12 text-center text-sm text-neutral-500">
          Loading /api/items (400ms simulated latency)...
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-neutral-200 dark:border-neutral-800 text-neutral-500">
                <th className="py-2 pr-3">PO Number</th>
                <th className="py-2 pr-3">Vendor</th>
                <th className="py-2 pr-3">Category</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Date</th>
                <th className="py-2 pr-3 text-right">Amount (IDR)</th>
                <th className="py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {data?.items.map((item) => (
                <tr
                  key={item.id}
                  className="border-b border-neutral-100 dark:border-neutral-900 hover:bg-neutral-50 dark:hover:bg-neutral-900/50"
                >
                  <td className="py-2 pr-3 font-mono">{item.poNumber}</td>
                  <td className="py-2 pr-3">{item.vendor}</td>
                  <td className="py-2 pr-3">{item.category}</td>
                  <td className="py-2 pr-3">{item.status}</td>
                  <td className="py-2 pr-3 font-mono">{item.date}</td>
                  <td className="py-2 pr-3 text-right font-mono">
                    Rp {item.amount.toLocaleString("id-ID")}
                  </td>
                  <td className="py-2 text-right">
                    <button
                      type="button"
                      onClick={() => onSelectItem(item.id)}
                      className="rounded border border-neutral-300 dark:border-neutral-700 px-2.5 py-1 text-xs font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800"
                    >
                      Detail
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-4 flex items-center justify-between text-xs">
        <span className="text-neutral-500">
          Page {queryParams.page} of {totalPages}
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={queryParams.page <= 1}
            onClick={() =>
              onChangeParams((prev) => ({ ...prev, page: prev.page - 1 }))
            }
            className="rounded border border-neutral-300 dark:border-neutral-700 px-3 py-1 disabled:opacity-40"
          >
            Prev
          </button>
          <button
            type="button"
            disabled={queryParams.page >= totalPages}
            onClick={() =>
              onChangeParams((prev) => ({ ...prev, page: prev.page + 1 }))
            }
            className="rounded border border-neutral-300 dark:border-neutral-700 px-3 py-1 disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>
    </section>
  );
}

interface TransactionDetailPanelProps {
  itemId: string;
  onBack: () => void;
  onUpdated: (item: ErpTransaction) => void;
}

function TransactionDetailPanel({
  itemId,
  onBack,
  onUpdated,
}: TransactionDetailPanelProps) {
  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["erp-item", itemId],
    queryFn: () => fetchItemById(itemId),
  });

  const [status, setStatus] = useState<ErpTransactionStatus | null>(null);

  const mutation = useMutation({
    mutationFn: updateItemStatus,
    onSuccess: (updated) => {
      onUpdated(updated);
    },
  });

  const currentStatus = status ?? data?.status ?? "Draft";

  return (
    <section className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="rounded border border-neutral-300 dark:border-neutral-700 px-3 py-1 text-xs font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            &larr; Back to List
          </button>
          <h2 className="text-base font-semibold">
            Transaction Detail: {itemId}
          </h2>
          <RenderCounter label="TransactionDetailPanel" />
        </div>
        {isFetching && (
          <span className="rounded bg-blue-500/10 px-2 py-0.5 text-xs font-medium text-blue-600 dark:text-blue-400">
            Fetching Detail (400ms)...
          </span>
        )}
      </div>

      {isLoading || !data ? (
        <div className="py-10 text-center text-sm text-neutral-500">
          Loading transaction detail...
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate({ id: data.id, status: currentStatus });
          }}
          className="space-y-4 text-sm"
        >
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 rounded-lg bg-neutral-50 dark:bg-neutral-900 p-3 text-xs">
            <div>
              <span className="text-neutral-500 block">PO Number</span>
              <strong className="font-mono">{data.poNumber}</strong>
            </div>
            <div>
              <span className="text-neutral-500 block">Vendor</span>
              <strong>{data.vendor}</strong>
            </div>
            <div>
              <span className="text-neutral-500 block">Date</span>
              <strong className="font-mono">{data.date}</strong>
            </div>
            <div>
              <span className="text-neutral-500 block">Amount</span>
              <strong className="font-mono">
                Rp {data.amount.toLocaleString("id-ID")}
              </strong>
            </div>
          </div>

          <label className="block max-w-xs">
            <span className="text-xs font-medium text-neutral-600 dark:text-neutral-400">
              Update Status
            </span>
            <select
              value={currentStatus}
              onChange={(e) =>
                setStatus(e.target.value as ErpTransactionStatus)
              }
              className="mt-1 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-1.5 text-sm"
            >
              {STATUS_OPTIONS.filter((s) => s !== "all").map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={mutation.isLoading}
              className="rounded-lg bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 px-4 py-2 text-xs font-semibold disabled:opacity-50"
            >
              {mutation.isLoading ? "Saving..." : "Save Status"}
            </button>
            {mutation.isSuccess && (
              <span className="text-xs text-emerald-600 dark:text-emerald-400">
                Saved! Click &ldquo;Back to List&rdquo; to observe cache behavior.
              </span>
            )}
          </div>
        </form>
      )}
    </section>
  );
}

const INITIAL_METRICS_SNAPSHOT = getApiMetricsSnapshot();

export function QueryCacheLab() {
  const [mode, setMode] = useState<ExperimentMode>("broken");
  const [parentTick, setParentTick] = useState(0);
  const [isBurstRunning, setIsBurstRunning] = useState(false);
  const [lastBurstSummary, setLastBurstSummary] = useState<string | null>(null);

  // Broken client (`staleTime: 0`) & Optimized client (`staleTime: 30s`)
  const [brokenClient] = useState(() => createBrokenQueryClient());
  const [optimizedClient] = useState(() => createOptimizedQueryClient());

  const activeClient = mode === "broken" ? brokenClient : optimizedClient;

  const metrics = useSyncExternalStore(
    subscribeApiMetrics,
    getApiMetricsSnapshot,
    () => INITIAL_METRICS_SNAPSHOT
  );

  const avgLatencyMs =
    metrics.totalRequests > 0
      ? Math.round(metrics.totalNetworkMs / metrics.totalRequests)
      : 0;

  const { snapshots, recordSnapshot, clearSnapshots } =
    useLabComparison("exp-01");

  const getCurrentMetrics = (): LabMetricItem[] => [
    {
      label: "HTTP Requests",
      value: metrics.totalRequests,
      numericValue: metrics.totalRequests,
    },
    {
      label: "Network Time",
      value: metrics.totalNetworkMs,
      numericValue: metrics.totalNetworkMs,
      unit: "ms",
    },
    {
      label: "List / Detail",
      value: `${metrics.listRequests} / ${metrics.detailRequests}`,
    },
  ];

  const handleModeSwitch = (nextMode: ExperimentMode) => {
    if (nextMode !== mode && metrics.totalRequests > 0) {
      recordSnapshot(mode, getCurrentMetrics());
    }
    resetApiMetrics();
    brokenClient.clear();
    optimizedClient.clear();
    setParentTick(0);
    setLastBurstSummary(null);
    setMode(nextMode);
  };

  const handleParentTick = () => {
    setParentTick((t) => t + 1);
    if (mode === "broken") {
      // Simulates cache wipe when QueryClient is recreated on parent re-render
      brokenClient.resetQueries();
    }
  };

  const handleSimulateMultiUserBurst = async (userCount = 20) => {
    if (isBurstRunning) return;
    setIsBurstRunning(true);
    setLastBurstSummary(null);
    resetApiMetrics();
    const startMs = performance.now();

    const listParams: ItemsQueryParams = {
      page: 1,
      pageSize: PAGE_SIZE,
      search: "",
      status: "all",
    };

    try {
      await Promise.all(
        Array.from({ length: userCount }, async (_, idx) => {
          const userClient =
            mode === "broken"
              ? createBrokenQueryClient()
              : createOptimizedQueryClient();
          const itemId = `erp-${String((idx % 25) + 1).padStart(4, "0")}`;

          // 1. Open PO List
          await userClient.fetchQuery({
            queryKey: ["erp-items", listParams],
            queryFn: () => fetchItems(listParams),
          });

          // 2. Open PO Detail
          await userClient.fetchQuery({
            queryKey: ["erp-item", itemId],
            queryFn: () => fetchItemById(itemId),
          });

          // 3. Back to PO List (staleTime: 0 refetches; staleTime: 30s serves from cache)
          await userClient.fetchQuery({
            queryKey: ["erp-items", listParams],
            queryFn: () => fetchItems(listParams),
          });

          // 4. Switch Tab & 5. Parent UI Tick
          if (mode === "broken") {
            await userClient.refetchQueries({
              queryKey: ["erp-items", listParams],
            });
            await userClient.resetQueries({
              queryKey: ["erp-items", listParams],
            });
          }

          userClient.clear();
        })
      );

      const wallMs = Math.round(performance.now() - startMs);
      const snap = getApiMetricsSnapshot();
      const burstAvg =
        snap.totalRequests > 0
          ? Math.round(snap.totalNetworkMs / snap.totalRequests)
          : 0;
      setLastBurstSummary(
        `${userCount} Users (${mode.toUpperCase()}): ${snap.totalRequests} HTTP reqs | Avg ${burstAvg}ms/req | Wall time ${(wallMs / 1000).toFixed(1)}s`
      );
    } finally {
      setIsBurstRunning(false);
    }
  };

  return (
    <div className="space-y-5">
      <LabModeToggle
        mode={mode}
        onChange={handleModeSwitch}
        brokenHint="new QueryClient() dibuat ulang di dalam render body (staleTime: 0), sehingga cache terhapus tiap parent re-render."
        optimizedHint="useState(() => new QueryClient()) dengan staleTime: 30s & keepPreviousData menjaga cache tetap utuh."
        rightSlot={<RenderCounter label="ParentShell" />}
      />

      <LabChecklist
        steps={[
          "Di Broken Mode, klik Trigger Parent UI Tick atau Simulate 20 Users Burst.",
          "Perhatikan jumlah HTTP Requests dan Network Time yang terus bertambah.",
          "Pindah ke Optimized Mode lalu ulangi aksi yang sama — request yang sama tidak perlu fetch ulang.",
        ]}
        targetNote="Di Optimized Mode, Parent UI Tick tidak menghapus cache dan Simulate 20 Users Burst jauh lebih sedikit memukul API."
      />

      <LabComparisonStrip
        mode={mode}
        snapshots={snapshots}
        onRecordCurrent={() => recordSnapshot(mode, getCurrentMetrics())}
        onClear={clearSnapshots}
      />

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleParentTick}
              className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-neutral-950 hover:bg-amber-600"
            >
              Trigger Parent UI Tick ({parentTick})
            </button>
            <button
              type="button"
              disabled={isBurstRunning}
              onClick={() => handleSimulateMultiUserBurst(20)}
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {isBurstRunning
                ? "Simulating 20 Users..."
                : "Simulate 20 Users Burst"}
            </button>
            <button
              type="button"
              onClick={() => {
                resetApiMetrics();
                setLastBurstSummary(null);
                brokenClient.clear();
                optimizedClient.clear();
              }}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
            >
              Reset Metrics &amp; Cache
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-xs tabular-nums">
            <span
              data-testid="http-total-count"
              className="rounded-md bg-slate-100 px-2.5 py-1 dark:bg-zinc-800"
            >
              HTTP Requests: <strong>{metrics.totalRequests}</strong>
            </span>
            <span className="rounded-md bg-slate-100 px-2.5 py-1 dark:bg-zinc-800">
              List: <strong>{metrics.listRequests}</strong>
            </span>
            <span className="rounded-md bg-slate-100 px-2.5 py-1 dark:bg-zinc-800">
              Detail: <strong>{metrics.detailRequests}</strong>
            </span>
            <span className="rounded-md bg-slate-100 px-2.5 py-1 dark:bg-zinc-800">
              Avg/Req: <strong>{avgLatencyMs}ms</strong>
            </span>
            <span
              data-testid="http-total-ms"
              className="rounded-md bg-slate-100 px-2.5 py-1 dark:bg-zinc-800"
            >
              Network Time: <strong>{metrics.totalNetworkMs}ms</strong>
            </span>
          </div>
        </div>

        {lastBurstSummary && (
          <div className="mt-3 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 font-mono text-xs text-indigo-800 dark:border-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-200">
            {lastBurstSummary}
          </div>
        )}

        {metrics.logs.length > 0 && (
          <div className="mt-3 max-h-24 overflow-y-auto rounded-lg bg-zinc-900 p-2.5 font-mono text-[11px] text-zinc-200">
            {metrics.logs.map((entry, idx) => (
              <div key={`${entry}-${idx}`}>{entry}</div>
            ))}
          </div>
        )}
      </section>

      <QueryClientProvider client={activeClient}>
        <TransactionsWorkspace key={mode} mode={mode} />
      </QueryClientProvider>

      <LabDetailsAccordion title="Catatan Teknis: QueryClient Lifecycle & StaleTime">
        <ul className="list-disc space-y-1.5 pl-4">
          <li>
            <strong>Broken:</strong> <code>new QueryClient()</code> di render
            body membuat instance cache baru setiap parent komponen re-render.
          </li>
          <li>
            <strong>Optimized:</strong> <code>useState(() =&gt; new QueryClient())</code>{" "}
            menjaga instance cache tetap stabil sepanjang siklus hidup halaman,
            ditambah <code>staleTime: 30_000</code> dan{" "}
            <code>keepPreviousData: true</code>.
          </li>
        </ul>
      </LabDetailsAccordion>
    </div>
  );
}
