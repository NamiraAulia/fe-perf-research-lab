import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  PO_STAMPING_DATASET,
  PO_STATUS_OPTIONS,
  PO_SUPPLIER_OPTIONS,
  type PoStampingRow,
  type PoStampingStatus,
} from "@/experiments/02-table-rerender/poStampingData";
import { RenderCounter } from "@/components/RenderCounter";
import { LabShell } from "@/components/lab/LabShell";
import {
  useLabComparison,
  type LabMetricItem,
} from "@/components/lab/LabComparisonStrip";

export interface PoStampingShellProps {
  mode: "broken" | "optimized";
  isDetailOpen: boolean;
  isExportOpen: boolean;
  selectedPo: PoStampingRow | null;
  onOpenDetail: (po: PoStampingRow) => void;
  onOpenExport: () => void;
  filteredRowsCallback?: (rows: PoStampingRow[]) => void;
  children?: React.ReactNode;
}

const PAGE_SIZE = 10;

export function PoStampingShell({
  mode,
  selectedPo,
  onOpenDetail,
  onOpenExport,
  filteredRowsCallback,
  children,
}: PoStampingShellProps) {
  const [supplierFilter, setSupplierFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [searchInput, setSearchInput] = useState<string>("");
  const [appliedSearch, setAppliedSearch] = useState<string>("");
  const [page, setPage] = useState<number>(1);
  const [jsStats, setJsStats] = useState<{ count: number; sizeKb: number }>({
    count: 0,
    sizeKb: 0,
  });
  const { recordSnapshot } = useLabComparison("exp-03");

  const measureJsResources = useCallback(() => {
    if (typeof window === "undefined" || !("performance" in window)) return;
    const resources = performance.getEntriesByType(
      "resource"
    ) as PerformanceResourceTiming[];
    const jsEntries = resources.filter(
      (r) =>
        r.initiatorType === "script" ||
        r.name.includes("/_next/static/chunks/") ||
        r.name.endsWith(".js")
    );
    const seen = new Set<string>();
    let totalBytes = 0;
    for (const entry of jsEntries) {
      if (seen.has(entry.name)) continue;
      seen.add(entry.name);
      totalBytes += entry.decodedBodySize || entry.transferSize || 0;
    }
    setJsStats({
      count: seen.size,
      sizeKb: Number((totalBytes / 1024).toFixed(1)),
    });
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(measureJsResources, 250);
    let observer: PerformanceObserver | null = null;
    if (typeof PerformanceObserver !== "undefined") {
      try {
        observer = new PerformanceObserver(() => {
          measureJsResources();
        });
        observer.observe({ type: "resource", buffered: true });
      } catch {
        // Fallback to initial timeout measurement if observer type unsupported.
      }
    }
    return () => {
      window.clearTimeout(timer);
      observer?.disconnect();
    };
  }, [measureJsResources]);

  const getCurrentMetrics = useCallback((): LabMetricItem[] => {
    return [
      {
        label: "JS Chunks Loaded",
        value: jsStats.count,
        numericValue: jsStats.count,
      },
      {
        label: "Decoded JS",
        value: jsStats.sizeKb,
        numericValue: jsStats.sizeKb,
        unit: "KB",
      },
      {
        label: "First Load JS (Build)",
        value: mode === "broken" ? 400 : 92.6,
        numericValue: mode === "broken" ? 400 : 92.6,
        unit: "kB",
      },
      {
        label: "Import Strategy",
        value: mode === "broken" ? "Static" : "next/dynamic",
      },
    ];
  }, [jsStats.count, jsStats.sizeKb, mode]);

  useEffect(() => {
    if (jsStats.count > 0) {
      recordSnapshot(mode, getCurrentMetrics());
    }
  }, [jsStats.count, jsStats.sizeKb, mode, recordSnapshot, getCurrentMetrics]);

  const filteredRows = useMemo(() => {
    const q = appliedSearch.trim().toLowerCase();
    const result = PO_STAMPING_DATASET.filter((row) => {
      if (supplierFilter !== "ALL" && row.supplierName !== supplierFilter) {
        return false;
      }
      if (
        statusFilter !== "ALL" &&
        row.status !== (statusFilter as PoStampingStatus)
      ) {
        return false;
      }
      if (q) {
        return (
          row.poNumber.toLowerCase().includes(q) ||
          row.supplierName.toLowerCase().includes(q) ||
          row.supplierCode.toLowerCase().includes(q)
        );
      }
      return true;
    });
    return result;
  }, [supplierFilter, statusFilter, appliedSearch]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredRows.slice(start, start + PAGE_SIZE);
  }, [filteredRows, safePage]);

  const isBroken = mode === "broken";

  const handleOpenExportClick = () => {
    filteredRowsCallback?.(filteredRows);
    onOpenExport();
  };

  const counterRouteHref = isBroken
    ? "/exp/03-bundle-splitting/optimized"
    : "/exp/03-bundle-splitting/broken";

  return (
    <LabShell
      labNumber={`Lab 03 · ${isBroken ? "Broken Route" : "Optimized Route"}`}
      category={`Bundle Splitting · ${isBroken ? "Static Import" : "next/dynamic"}`}
      title="Halaman List Berat Karena Drawer & Modal"
      summary="Halaman list PO Stamping (pageSize = 10, identik dengan MKM) dengan Detail Drawer & Export Modal berbasis Ant Design."
      currentPath={`/exp/03-bundle-splitting/${mode}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/exp/03-bundle-splitting"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            &larr; Kembali ke Overview &amp; Perbandingan
          </Link>
          <button
            type="button"
            onClick={() => window.location.assign(counterRouteHref)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition ${
              isBroken
                ? "bg-emerald-600 hover:bg-emerald-700"
                : "bg-rose-600 hover:bg-rose-700"
            }`}
          >
            <span>
              {isBroken
                ? "Buka Route Optimized (Cold Load)"
                : "Buka Route Broken (Cold Load)"}
            </span>
            <span aria-hidden="true">&rarr;</span>
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center rounded-md px-2.5 py-1 text-[11px] font-semibold ${
              isBroken
                ? "bg-rose-600 text-white"
                : "bg-emerald-600 text-white"
            }`}
          >
            {isBroken
              ? "Aktif: Broken (Static Import)"
              : "Aktif: Optimized (next/dynamic)"}
          </span>
          <RenderCounter label="ListPageShell" />
        </div>
      </div>

      <section
        className={`rounded-xl border p-4 text-xs md:text-sm ${
          isBroken
            ? "border-rose-500/40 bg-rose-500/5"
            : "border-emerald-500/40 bg-emerald-500/5"
        }`}
      >
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2">
          <div>
            <span className="font-semibold">
              {isBroken
                ? "BROKEN — Static Eager Imports:"
                : "OPTIMIZED — next/dynamic + Conditional Mount:"}
            </span>{" "}
            {isBroken
              ? "HeavyDetailDrawer dan HeavyExportModal (beserta antd Drawer, Modal, Tabs, DatePicker, Table, Timeline, Statistic, & Icons) di-import secara statis di entry route sehingga masuk ke First Load JS awal."
              : "HeavyDetailDrawer dan HeavyExportModal dipisah via next/dynamic(..., { ssr: false }) dan dibungkus {isOpen && <Component />}. Chunk JS berat tidak diunduh sampai user mengklik Detail PO atau Export."}
          </div>
          {selectedPo && (
            <span className="font-mono text-xs text-neutral-500 shrink-0">
              Last selected PO: #{selectedPo.poNumber}
            </span>
          )}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3 font-mono text-xs tabular-nums">
          <span className="rounded bg-white/80 px-2 py-0.5 border border-neutral-200 dark:bg-zinc-900 dark:border-zinc-700">
            JS Chunks Loaded: <strong>{jsStats.count}</strong>
          </span>
          <span className="rounded bg-white/80 px-2 py-0.5 border border-neutral-200 dark:bg-zinc-900 dark:border-zinc-700">
            Decoded JS: <strong>{jsStats.sizeKb} KB</strong>
          </span>
          <span className="rounded bg-white/80 px-2 py-0.5 border border-neutral-200 dark:bg-zinc-900 dark:border-zinc-700">
            First Load JS (Build): <strong>{isBroken ? "400 kB" : "92.6 kB"}</strong>
          </span>
          <span className="text-[11px] font-sans text-emerald-700 dark:text-emerald-400">
            ✓ Snapshot otomatis tersimpan — lihat hasil perbandingan di halaman Overview.
          </span>
        </div>
      </section>

      <section className="rounded-lg border border-neutral-200 dark:border-neutral-800 p-4 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-medium text-neutral-500 mb-1">
              Supplier Name
            </label>
            <select
              value={supplierFilter}
              onChange={(e) => {
                setSupplierFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-md border border-neutral-300 dark:border-neutral-700 bg-transparent px-2.5 py-1.5 text-xs"
            >
              <option value="ALL">All Suppliers</option>
              {PO_SUPPLIER_OPTIONS.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-500 mb-1">
              Status
            </label>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-md border border-neutral-300 dark:border-neutral-700 bg-transparent px-2.5 py-1.5 text-xs"
            >
              <option value="ALL">All Status</option>
              {PO_STATUS_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-500 mb-1">
              Search PO / Supplier
            </label>
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="e.g. 37000012666 or MEKAR"
              className="w-full rounded-md border border-neutral-300 dark:border-neutral-700 bg-transparent px-2.5 py-1.5 text-xs"
            />
          </div>

          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={() => {
                setAppliedSearch(searchInput);
                setPage(1);
              }}
              className="px-3 py-1.5 rounded-md bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900 text-xs font-semibold"
            >
              Show
            </button>
            <button
              type="button"
              onClick={() => {
                setSupplierFilter("ALL");
                setStatusFilter("ALL");
                setSearchInput("");
                setAppliedSearch("");
                setPage(1);
              }}
              className="px-3 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 text-xs"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={handleOpenExportClick}
              className="ml-auto px-3 py-1.5 rounded-md bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
            >
              Export List PO
            </button>
          </div>
        </div>

        <div className="overflow-x-auto border-t border-neutral-200 dark:border-neutral-800 pt-3">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-neutral-200 dark:border-neutral-800 text-neutral-500 uppercase">
                <th className="py-2 pr-3">PO Number</th>
                <th className="py-2 pr-3">Supplier Code</th>
                <th className="py-2 pr-3">Supplier Name</th>
                <th className="py-2 pr-3">Destination</th>
                <th className="py-2 pr-3">Created</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {visibleRows.map((row) => (
                <tr key={row.id} className="hover:bg-neutral-50 dark:hover:bg-neutral-900/40">
                  <td className="py-2 pr-3 font-mono font-medium">
                    {row.poNumber}
                  </td>
                  <td className="py-2 pr-3 font-mono">{row.supplierCode}</td>
                  <td className="py-2 pr-3">{row.supplierName}</td>
                  <td className="py-2 pr-3 max-w-xs truncate">
                    {row.destination}
                  </td>
                  <td className="py-2 pr-3">{row.createdDate}</td>
                  <td className="py-2 pr-3">
                    <span
                      className={`inline-block rounded px-1.5 py-0.5 font-medium ${
                        row.status === "Delay"
                          ? "bg-red-500/15 text-red-600 dark:text-red-400"
                          : row.status === "Delivered"
                            ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                            : "bg-blue-500/15 text-blue-600 dark:text-blue-400"
                      }`}
                    >
                      {row.status}
                    </span>
                  </td>
                  <td className="py-2 text-right">
                    <button
                      type="button"
                      onClick={() => onOpenDetail(row)}
                      className="px-2.5 py-1 rounded border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 font-medium"
                    >
                      Detail PO
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between text-xs text-neutral-500 pt-2 border-t border-neutral-200 dark:border-neutral-800">
          <span>
            Showing {visibleRows.length} of {filteredRows.length} PO rows (page{" "}
            {safePage}/{totalPages})
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-2.5 py-1 rounded border border-neutral-300 dark:border-neutral-700 disabled:opacity-40"
            >
              Prev
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-2.5 py-1 rounded border border-neutral-300 dark:border-neutral-700 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </section>

      {children}
    </LabShell>
  );
}
