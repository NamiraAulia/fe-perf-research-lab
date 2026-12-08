export type DeliveryTab = "all" | "pending" | "partial" | "completed";

export type DeliveryStatus = "Pending" | "Partial" | "Completed";

export interface DeliveryOrderRow {
  id: string;
  poNumber: string;
  deliveryNo: string;
  vendor: string;
  plant: string;
  status: DeliveryStatus;
  qty: number;
  dtsDate: string;
}

export interface DeliverySummaryMetrics {
  totalRows: number;
  totalQty: number;
  pendingCount: number;
  partialCount: number;
  completedCount: number;
}

export const DELIVERY_TABS: { key: DeliveryTab; label: string }[] = [
  { key: "all", label: "All Deliveries" },
  { key: "pending", label: "Pending" },
  { key: "partial", label: "Partial" },
  { key: "completed", label: "Completed" },
];

const VENDORS = [
  "PT Karya Baja Nusantara",
  "PT Dharma Polimetal Tbk",
  "PT Astra Otoparts",
  "PT Indospring Tbk",
  "PT Steel Pipe Industry",
  "PT Gemala Kempa Daya",
];

const PLANTS = ["Plant 1 - Cikarang", "Plant 2 - Karawang", "Plant 3 - Sunter"];

const STATUSES: DeliveryStatus[] = ["Pending", "Partial", "Completed"];

export const DELIVERY_ROW_COUNT = 200;

export const DELIVERY_ROWS: DeliveryOrderRow[] = Array.from(
  { length: DELIVERY_ROW_COUNT },
  (_, index) => {
    const seq = String(index + 1).padStart(4, "0");
    const status = STATUSES[index % STATUSES.length];
    const day = String((index % 28) + 1).padStart(2, "0");
    const month = index % 2 === 0 ? "11" : "12";

    return {
      id: `DEL-${seq}`,
      poNumber: `PO-MKM-2026-${String(4100 + (index % 85)).padStart(4, "0")}`,
      deliveryNo: `DN-26${month}-${seq}`,
      vendor: VENDORS[index % VENDORS.length],
      plant: PLANTS[index % PLANTS.length],
      status,
      qty: ((index * 17) % 450) + 50,
      dtsDate: `2026-${month}-${day}`,
    };
  },
);

export function filterDeliveryRows(
  rows: DeliveryOrderRow[],
  activeTab: DeliveryTab,
  searchQuery: string,
  statusFilter: "ALL" | DeliveryStatus,
): DeliveryOrderRow[] {
  const normalizedQuery = searchQuery.trim().toLowerCase();

  return rows.filter((row) => {
    if (activeTab !== "all" && row.status.toLowerCase() !== activeTab) {
      return false;
    }
    if (statusFilter !== "ALL" && row.status !== statusFilter) {
      return false;
    }
    if (normalizedQuery) {
      const matchesPo = row.poNumber.toLowerCase().includes(normalizedQuery);
      const matchesDn = row.deliveryNo.toLowerCase().includes(normalizedQuery);
      const matchesVendor = row.vendor.toLowerCase().includes(normalizedQuery);
      if (!matchesPo && !matchesDn && !matchesVendor) {
        return false;
      }
    }
    return true;
  });
}

export function computeSummaryMetrics(
  rows: DeliveryOrderRow[],
): DeliverySummaryMetrics {
  let totalQty = 0;
  let pendingCount = 0;
  let partialCount = 0;
  let completedCount = 0;

  for (const row of rows) {
    totalQty += row.qty;
    if (row.status === "Pending") pendingCount += 1;
    else if (row.status === "Partial") partialCount += 1;
    else completedCount += 1;
  }

  return {
    totalRows: rows.length,
    totalQty,
    pendingCount,
    partialCount,
    completedCount,
  };
}
