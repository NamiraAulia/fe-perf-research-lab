import { ErpTransaction, ErpTransactionStatus } from "@/lib/mockData";

export interface ItemsQueryParams {
  page: number;
  pageSize: number;
  search: string;
  status: ErpTransactionStatus | "all";
}

export interface ItemsPageResult {
  items: ErpTransaction[];
  total: number;
  page: number;
  pageSize: number;
  latencyMs: number;
  serverTimestamp: string;
}

export interface ApiMetricsSnapshot {
  listRequests: number;
  detailRequests: number;
  mutationRequests: number;
  totalRequests: number;
  lastDurationMs: number | null;
  totalNetworkMs: number;
  logs: string[];
}

let metrics: ApiMetricsSnapshot = {
  listRequests: 0,
  detailRequests: 0,
  mutationRequests: 0,
  totalRequests: 0,
  lastDurationMs: null,
  totalNetworkMs: 0,
  logs: [],
};

const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

function recordRequest(
  type: "list" | "detail" | "mutation",
  description: string,
  durationMs: number
) {
  const rounded = Math.round(durationMs);
  const nextLogs = [
    `[${type.toUpperCase()}] ${description} (${rounded}ms)`,
    ...metrics.logs,
  ].slice(0, 8);

  metrics = {
    listRequests: metrics.listRequests + (type === "list" ? 1 : 0),
    detailRequests: metrics.detailRequests + (type === "detail" ? 1 : 0),
    mutationRequests: metrics.mutationRequests + (type === "mutation" ? 1 : 0),
    totalRequests: metrics.totalRequests + 1,
    lastDurationMs: rounded,
    totalNetworkMs: metrics.totalNetworkMs + rounded,
    logs: nextLogs,
  };
  notify();
}

export function subscribeApiMetrics(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getApiMetricsSnapshot(): ApiMetricsSnapshot {
  return metrics;
}

export function resetApiMetrics() {
  metrics = {
    listRequests: 0,
    detailRequests: 0,
    mutationRequests: 0,
    totalRequests: 0,
    lastDurationMs: null,
    totalNetworkMs: 0,
    logs: [],
  };
  notify();
}

export async function fetchItems(
  params: ItemsQueryParams
): Promise<ItemsPageResult> {
  const qs = new URLSearchParams({
    page: String(params.page),
    pageSize: String(params.pageSize),
    search: params.search,
    status: params.status,
  });
  const url = `/api/items?${qs.toString()}`;
  const start = performance.now();
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to fetch items: ${res.status}`);
  }
  const data = (await res.json()) as ItemsPageResult;
  recordRequest("list", `GET ${url}`, performance.now() - start);
  return data;
}

export async function fetchItemById(id: string): Promise<ErpTransaction> {
  const url = `/api/items?id=${encodeURIComponent(id)}`;
  const start = performance.now();
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to fetch item ${id}: ${res.status}`);
  }
  const data = (await res.json()) as ErpTransaction;
  recordRequest("detail", `GET ${url}`, performance.now() - start);
  return data;
}

export async function updateItemStatus(payload: {
  id: string;
  status: ErpTransactionStatus;
}): Promise<ErpTransaction> {
  const start = performance.now();
  const res = await fetch("/api/items", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`Failed to update item ${payload.id}: ${res.status}`);
  }
  const data = (await res.json()) as ErpTransaction;
  recordRequest(
    "mutation",
    `PATCH /api/items (${payload.id})`,
    performance.now() - start
  );
  return data;
}
