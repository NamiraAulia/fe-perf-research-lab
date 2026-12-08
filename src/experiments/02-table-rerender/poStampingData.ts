export type PoStampingStatus = "Delay" | "On Progress" | "Delivered" | "Partial";

export interface PoStampingRow {
  id: number;
  poNumber: string;
  supplierCode: string;
  supplierName: string;
  destination: string;
  createdDate: string;
  modifiedDate: string;
  status: PoStampingStatus;
  totalItems: number;
}

const SUPPLIERS: Array<{ code: string; name: string }> = [
  { code: "100024", name: "MEKAR ARMADA JAYA" },
  { code: "100616", name: "RHODA BAKTI JAYA" },
  { code: "100312", name: "YOROZU AUTOMOTIVE INDONESIA" },
  { code: "100488", name: "FUTABA INDUSTRIAL INDONESIA" },
  { code: "100709", name: "G-TEKT INDONESIA MANUFACTURING" },
  { code: "100851", name: "METINDO ERA SAKTI" },
  { code: "100920", name: "AT INDONESIA" },
  { code: "101045", name: "GEMALA KEMPA DAYA" },
];

const DESTINATIONS = [
  "MKM1 - MITSUBISHI KRAMAYUDHA MOTORS AND MANUFACTURING - STAMPING",
  "MKM2 - MITSUBISHI KRAMAYUDHA MOTORS AND MANUFACTURING - ENGINE",
];

const STATUSES: PoStampingStatus[] = [
  "Delay",
  "On Progress",
  "Delivered",
  "Partial",
];

function formatDdMmYyyy(dayOffset: number): string {
  const base = new Date(Date.UTC(2026, 10, 1 + (dayOffset % 28)));
  const dd = String(base.getUTCDate()).padStart(2, "0");
  const mm = String(base.getUTCMonth() + 1).padStart(2, "0");
  const yyyy = base.getUTCFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function generatePoStampingDataset(count = 600): PoStampingRow[] {
  const rows: PoStampingRow[] = [];
  for (let i = 0; i < count; i++) {
    const supplier = SUPPLIERS[i % SUPPLIERS.length];
    const poBase = 37000012666 + i * 17;
    rows.push({
      id: 700 + i,
      poNumber: String(poBase),
      supplierCode: supplier.code,
      supplierName: supplier.name,
      destination: DESTINATIONS[i % DESTINATIONS.length],
      createdDate: formatDdMmYyyy(i),
      modifiedDate: formatDdMmYyyy(i + (i % 4)),
      status: STATUSES[i % STATUSES.length],
      totalItems: 10 + (i % 45),
    });
  }
  return rows;
}

export const PO_STAMPING_DATASET: PoStampingRow[] =
  generatePoStampingDataset(600);

export const PO_SUPPLIER_OPTIONS = SUPPLIERS.map((s) => s.name);
export const PO_STATUS_OPTIONS: PoStampingStatus[] = STATUSES;
