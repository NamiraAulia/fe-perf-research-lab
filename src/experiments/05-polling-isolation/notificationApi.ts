export interface PoNotification {
  id: string;
  poNumber: string;
  title: string;
  vendor: string;
  plant: string;
  timeAgo: string;
  unread: boolean;
}

export interface NotificationPage {
  items: PoNotification[];
  page: number;
  nextPage: number | null;
  unreadCount: number;
}

export interface PollingMetricsSnapshot {
  totalRequests: number;
  pageRequests: number;
  countRequests: number;
  lastUpdatedAt: string | null;
  serverTick: number;
}

const VENDORS = [
  "PT MEKAR ARMADA JAYA",
  "PT ASTRA OTOPARTS TBK",
  "PT DENSO INDONESIA",
  "PT KAYABA INDONESIA",
  "PT SHOWA INDONESIA MFG",
];

const PLANTS = ["Bekasi Plant 1", "Cikarang Plant 2", "Karawang Plant 3"];

const EVENTS = [
  "PO Stamping siap diverifikasi",
  "EDeliveryNote menunggu approval",
  "Revisi Qty Item PO disetujui",
  "Dokumen Surat Jalan terunggah",
  "Jadwal kedatangan material diperbarui",
];

export const PAGE_SIZE = 10;
export const TOTAL_PAGES = 3;
export const MKM_POLL_INTERVAL_MS = 3000;

const ALL_NOTIFICATIONS: PoNotification[] = Array.from(
  { length: PAGE_SIZE * TOTAL_PAGES },
  (_, index) => {
    const poNumber = `370000${12650 + index}`;
    const vendor = VENDORS[index % VENDORS.length];
    const plant = PLANTS[index % PLANTS.length];
    const eventText = EVENTS[index % EVENTS.length];
    return {
      id: `notif-${index + 1}`,
      poNumber,
      title: `${eventText} — PO ${poNumber}`,
      vendor,
      plant,
      timeAgo: `${(index + 1) * 2} menit lalu`,
      unread: index < 7,
    };
  },
);

let metrics: PollingMetricsSnapshot = {
  totalRequests: 0,
  pageRequests: 0,
  countRequests: 0,
  lastUpdatedAt: null,
  serverTick: 0,
};

const listeners = new Set<() => void>();

function emitMetrics() {
  metrics = { ...metrics };
  listeners.forEach((listener) => listener());
}

export function subscribePollingMetrics(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getPollingMetricsSnapshot(): PollingMetricsSnapshot {
  return metrics;
}

export function resetPollingMetrics(): void {
  metrics = {
    totalRequests: 0,
    pageRequests: 0,
    countRequests: 0,
    lastUpdatedAt: null,
    serverTick: 0,
  };
  emitMetrics();
}

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function fetchNotificationsPage(
  page: number,
): Promise<NotificationPage> {
  await wait(35);

  if (page === 1) {
    metrics.serverTick += 1;
  }
  metrics.totalRequests += 1;
  metrics.pageRequests += 1;
  metrics.lastUpdatedAt = nowTimeLabel();
  emitMetrics();

  const start = (page - 1) * PAGE_SIZE;
  const slice = ALL_NOTIFICATIONS.slice(start, start + PAGE_SIZE).map(
    (item, idx) =>
      page === 1 && idx === 0
        ? {
            ...item,
            title: `[Tick #${metrics.serverTick}] ${item.title}`,
          }
        : item,
  );

  return {
    items: slice,
    page,
    nextPage: page < TOTAL_PAGES ? page + 1 : null,
    unreadCount: 7 + (metrics.serverTick % 3),
  };
}

export async function fetchUnreadCount(): Promise<{
  unreadCount: number;
  serverTick: number;
}> {
  await wait(15);

  metrics.serverTick += 1;
  metrics.totalRequests += 1;
  metrics.countRequests += 1;
  metrics.lastUpdatedAt = nowTimeLabel();
  emitMetrics();

  return {
    unreadCount: 7 + (metrics.serverTick % 3),
    serverTick: metrics.serverTick,
  };
}
