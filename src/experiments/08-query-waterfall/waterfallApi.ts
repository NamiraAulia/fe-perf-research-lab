export interface TimelineEntry {
  id: "plants" | "suppliers" | "summary" | "dts";
  label: string;
  startMs: number;
  endMs: number | null;
  durationMs: number | null;
  status: "idle" | "fetching" | "done";
}

export interface PlantItem {
  code: string;
  name: string;
}

export interface PoSummaryStats {
  totalPo: number;
  onProgress: number;
  delay: number;
  delivered: number;
}

export interface PlanDtsRow {
  id: string;
  poNumber: string;
  supplier: string;
  plant: string;
  dtsDate: string;
  qty: number;
  status: "On Progress" | "Delay" | "Delivered";
}

export interface WaterfallSnapshot {
  runStartedAt: number | null;
  totalElapsedMs: number | null;
  entries: Record<TimelineEntry["id"], TimelineEntry>;
}

const INITIAL_ENTRIES: Record<TimelineEntry["id"], TimelineEntry> = {
  plants: {
    id: "plants",
    label: "1. Plant Master (260ms)",
    startMs: 0,
    endMs: null,
    durationMs: null,
    status: "idle",
  },
  suppliers: {
    id: "suppliers",
    label: "2. Supplier Options (320ms)",
    startMs: 0,
    endMs: null,
    durationMs: null,
    status: "idle",
  },
  summary: {
    id: "summary",
    label: "3. PO Summary Stats (380ms)",
    startMs: 0,
    endMs: null,
    durationMs: null,
    status: "idle",
  },
  dts: {
    id: "dts",
    label: "4. Plan DTS Rows (300ms)",
    startMs: 0,
    endMs: null,
    durationMs: null,
    status: "idle",
  },
};

let snapshot: WaterfallSnapshot = {
  runStartedAt: null,
  totalElapsedMs: null,
  entries: structuredClone(INITIAL_ENTRIES),
};

const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((cb) => cb());
}

export function subscribeWaterfall(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function getWaterfallSnapshot(): WaterfallSnapshot {
  return snapshot;
}

export function resetWaterfallTimeline() {
  snapshot = {
    runStartedAt: performance.now(),
    totalElapsedMs: null,
    entries: structuredClone(INITIAL_ENTRIES),
  };
  emit();
}

function recordStart(id: TimelineEntry["id"]) {
  const now = performance.now();
  const origin = snapshot.runStartedAt ?? now;
  const startMs = Math.max(0, Math.round(now - origin));

  snapshot = {
    ...snapshot,
    runStartedAt: origin,
    entries: {
      ...snapshot.entries,
      [id]: {
        ...snapshot.entries[id],
        startMs,
        endMs: null,
        durationMs: null,
        status: "fetching",
      },
    },
  };
  emit();
}

function recordEnd(id: TimelineEntry["id"]) {
  const now = performance.now();
  const origin = snapshot.runStartedAt ?? now;
  const endMs = Math.max(0, Math.round(now - origin));
  const prev = snapshot.entries[id];
  const durationMs = Math.max(1, endMs - prev.startMs);

  const nextEntries = {
    ...snapshot.entries,
    [id]: {
      ...prev,
      endMs,
      durationMs,
      status: "done" as const,
    },
  };

  const allDone = Object.values(nextEntries).every((e) => e.status === "done");
  const totalElapsedMs = allDone
    ? Math.max(...Object.values(nextEntries).map((e) => e.endMs ?? 0))
    : snapshot.totalElapsedMs;

  snapshot = {
    ...snapshot,
    totalElapsedMs,
    entries: nextEntries,
  };
  emit();
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function fetchPlantMaster(): Promise<PlantItem[]> {
  recordStart("plants");
  await wait(260);
  recordEnd("plants");
  return [
    { code: "PLT-KRW", name: "Plant 1 - Karawang" },
    { code: "PLT-CKR", name: "Plant 2 - Cikarang" },
    { code: "PLT-SNT", name: "Plant 3 - Sunter" },
  ];
}

export async function fetchSupplierFilterOptions(): Promise<string[]> {
  recordStart("suppliers");
  await wait(320);
  recordEnd("suppliers");
  return [
    "PT Karya Logam Presisi",
    "PT Nusantara Stamping",
    "PT Baja Mandiri Utama",
    "PT Mitra Sejahtera Jaya",
  ];
}

export async function fetchPoSummaryStats(
  period: string,
): Promise<PoSummaryStats> {
  recordStart("summary");
  await wait(380);
  recordEnd("summary");
  const offset = period.endsWith("Q1") ? 0 : period.endsWith("Q2") ? 12 : 24;
  return {
    totalPo: 148 + offset,
    onProgress: 64 + Math.floor(offset / 2),
    delay: 14 + Math.floor(offset / 4),
    delivered: 70 + Math.floor(offset / 3),
  };
}

export async function fetchPlanDtsSchedule(
  period: string,
): Promise<PlanDtsRow[]> {
  recordStart("dts");
  await wait(300);
  recordEnd("dts");
  return [
    {
      id: "DTS-01",
      poNumber: `PO-${period}-8801`,
      supplier: "PT Karya Logam Presisi",
      plant: "Plant 1 - Karawang",
      dtsDate: "2026-05-12",
      qty: 420,
      status: "On Progress",
    },
    {
      id: "DTS-02",
      poNumber: `PO-${period}-8802`,
      supplier: "PT Nusantara Stamping",
      plant: "Plant 2 - Cikarang",
      dtsDate: "2026-05-14",
      qty: 180,
      status: "Delay",
    },
    {
      id: "DTS-03",
      poNumber: `PO-${period}-8803`,
      supplier: "PT Baja Mandiri Utama",
      plant: "Plant 1 - Karawang",
      dtsDate: "2026-05-15",
      qty: 600,
      status: "Delivered",
    },
    {
      id: "DTS-04",
      poNumber: `PO-${period}-8804`,
      supplier: "PT Mitra Sejahtera Jaya",
      plant: "Plant 3 - Sunter",
      dtsDate: "2026-05-18",
      qty: 250,
      status: "On Progress",
    },
  ];
}
