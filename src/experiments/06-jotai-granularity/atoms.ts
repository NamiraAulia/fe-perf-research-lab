import { atom } from "jotai";
import {
  computeSummaryMetrics,
  DELIVERY_ROWS,
  DeliveryOrderRow,
  DeliveryStatus,
  DeliverySummaryMetrics,
  DeliveryTab,
  filterDeliveryRows,
} from "./data";

export const activeTabAtom = atom<DeliveryTab>("all");
export const searchQueryAtom = atom<string>("");
export const statusFilterAtom = atom<"ALL" | DeliveryStatus>("ALL");

// Set<string> provides O(1) lookup per row; updates always create a new Set reference.
export const checkedSetAtom = atom<Set<string>>(new Set<string>());

export const filteredRowsAtom = atom<DeliveryOrderRow[]>((get) => {
  const activeTab = get(activeTabAtom);
  const searchQuery = get(searchQueryAtom);
  const statusFilter = get(statusFilterAtom);
  return filterDeliveryRows(DELIVERY_ROWS, activeTab, searchQuery, statusFilter);
});

export const summaryMetricsAtom = atom<DeliverySummaryMetrics>((get) => {
  const rows = get(filteredRowsAtom);
  return computeSummaryMetrics(rows);
});

export const selectedCountAtom = atom<number>((get) => {
  return get(checkedSetAtom).size;
});

export const areAllFilteredSelectedAtom = atom<boolean>((get) => {
  const rows = get(filteredRowsAtom);
  if (rows.length === 0) return false;
  const checkedSet = get(checkedSetAtom);
  return rows.every((row) => checkedSet.has(row.id));
});

export const toggleRowCheckAtom = atom(null, (get, set, id: string) => {
  const next = new Set(get(checkedSetAtom));
  if (next.has(id)) {
    next.delete(id);
  } else {
    next.add(id);
  }
  set(checkedSetAtom, next);
});

export const toggleSelectAllFilteredAtom = atom(null, (get, set) => {
  const rows = get(filteredRowsAtom);
  const prev = get(checkedSetAtom);
  const allSelected = rows.length > 0 && rows.every((row) => prev.has(row.id));
  const next = new Set(prev);

  if (allSelected) {
    for (const row of rows) {
      next.delete(row.id);
    }
  } else {
    for (const row of rows) {
      next.add(row.id);
    }
  }

  set(checkedSetAtom, next);
});

export const clearSelectionAtom = atom(null, (_get, set) => {
  set(checkedSetAtom, new Set<string>());
});
