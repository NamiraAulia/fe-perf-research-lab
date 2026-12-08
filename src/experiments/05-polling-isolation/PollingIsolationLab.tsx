import React, { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { LabChecklist } from "@/components/lab/LabChecklist";
import {
  LabComparisonStrip,
  useLabComparison,
  type LabMetricItem,
} from "@/components/lab/LabComparisonStrip";
import { LabDetailsAccordion } from "@/components/lab/LabDetailsAccordion";
import { LabModeToggle } from "@/components/lab/LabModeToggle";
import {
  QueryClient,
  QueryClientProvider,
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  BellOutlined,
  CheckCircleOutlined,
  FileTextOutlined,
  MenuOutlined,
  SearchOutlined,
  SettingOutlined,
  TruckOutlined,
  UserOutlined,
} from "@ant-design/icons";
import {
  Avatar,
  Badge,
  Button,
  ConfigProvider,
  Input,
  Popover,
  Space,
  Switch,
  Tag,
  theme,
} from "antd";
import { RenderCounter } from "@/components/RenderCounter";
import {
  fetchNotificationsPage,
  fetchUnreadCount,
  getPollingMetricsSnapshot,
  MKM_POLL_INTERVAL_MS,
  NotificationPage,
  PoNotification,
  resetPollingMetrics,
  subscribePollingMetrics,
  TOTAL_PAGES,
} from "./notificationApi";

export type ExperimentMode = "broken" | "optimized";

const NAV_MENU_ITEMS = [
  { key: "dashboard", label: "Dashboard" },
  { key: "po-list", label: "PO Stamping" },
  { key: "e-delivery", label: "E-Delivery Note" },
  { key: "surat-jalan", label: "Surat Jalan" },
  { key: "gr-monitoring", label: "GR Monitoring" },
  { key: "invoice", label: "Invoice Match" },
  { key: "vendor-portal", label: "Vendor Portal" },
  { key: "plant-schedule", label: "Plant Schedule" },
  { key: "quality-check", label: "QC Inspection" },
  { key: "audit-log", label: "Audit Trail" },
  { key: "master-data", label: "Master Material" },
  { key: "settings", label: "Settings" },
];

function createLabQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 0,
        cacheTime: 5 * 60 * 1000,
        refetchOnWindowFocus: false,
        retry: false,
      },
    },
  });
}

function NotificationPopoverBody({
  pages,
  isLoading,
  isFetchingNextPage,
  hasNextPage,
  onLoadMore,
}: {
  pages: NotificationPage[];
  isLoading: boolean;
  isFetchingNextPage: boolean;
  hasNextPage: boolean;
  onLoadMore: () => void;
}) {
  const flatItems: PoNotification[] = pages.flatMap((p) => p.items);

  return (
    <div className="w-80 space-y-2">
      <div className="flex items-center justify-between border-b border-zinc-800 pb-2 text-xs text-zinc-400">
        <span>Notifikasi PO & Delivery ({flatItems.length} item)</span>
        <Tag color="blue">{pages.length} page loaded</Tag>
      </div>

      {isLoading ? (
        <div className="py-6 text-center text-xs text-zinc-400">
          Memuat notifikasi...
        </div>
      ) : (
        <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
          {flatItems.map((item) => (
            <div
              key={item.id}
              className="rounded border border-zinc-800 bg-zinc-900/70 p-2 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="font-medium text-zinc-100">{item.title}</span>
                {item.unread && (
                  <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-sky-400" />
                )}
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px] text-zinc-400">
                <span>{item.vendor}</span>
                <span>{item.timeAgo}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {hasNextPage && (
        <Button
          size="small"
          block
          loading={isFetchingNextPage}
          onClick={onLoadMore}
        >
          Load Page Berikutnya
        </Button>
      )}
    </div>
  );
}

function HeaderNavList({
  activeKey,
  onSelect,
}: {
  activeKey: string;
  onSelect: (key: string) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
          Global Navigation Bar (12 Items)
        </span>
        <RenderCounter label="NavMenu Items" />
      </div>
      <div className="flex flex-wrap gap-1.5">
        {NAV_MENU_ITEMS.map((item) => {
          const isActive = item.key === activeKey;
          return (
            <Button
              key={item.key}
              size="small"
              type={isActive ? "primary" : "default"}
              icon={
                item.key === "po-list" ? (
                  <FileTextOutlined />
                ) : item.key === "e-delivery" ? (
                  <TruckOutlined />
                ) : item.key === "settings" ? (
                  <SettingOutlined />
                ) : (
                  <MenuOutlined />
                )
              }
              onClick={() => onSelect(item.key)}
            >
              {item.label}
            </Button>
          );
        })}
      </div>
    </div>
  );
}

const MemoHeaderNavList = React.memo(HeaderNavList);

function HeaderSearchAndProfile() {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800 pt-3">
      <div className="flex items-center gap-2">
        <Input
          size="small"
          prefix={<SearchOutlined className="text-zinc-500" />}
          placeholder="Cari No. PO / Vendor MKM..."
          className="w-56"
        />
        <Tag icon={<CheckCircleOutlined />} color="success">
          Plant: Bekasi 1
        </Tag>
      </div>
      <div className="flex items-center gap-3">
        <RenderCounter label="Header Search & Profile" />
        <div className="flex items-center gap-2 rounded border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs">
          <Avatar size="small" icon={<UserOutlined />} />
          <span className="text-zinc-200">Admin MKM</span>
        </div>
      </div>
    </div>
  );
}

const MemoHeaderSearchAndProfile = React.memo(HeaderSearchAndProfile);

/**
 * BROKEN MODE:
 * Persis pola HeaderMenu lama di MKM:
 * - useInfiniteQuery(..., { refetchInterval: 3000 }) dipanggil langsung di HeaderMenu root.
 * - Setiap 3 detik, seluruh HeaderMenu + 12 NavMenu items + Search/Profile ikut re-render.
 * - Jika user sudah scroll ke page 2-3, setiap poll me-refetch semua page secara berurutan.
 */
function BrokenHeaderMenu({
  activeNav,
  onSelectNav,
  onPagesLoadedChange,
}: {
  activeNav: string;
  onSelectNav: (key: string) => void;
  onPagesLoadedChange: (count: number) => void;
}) {
  const queryClient = useQueryClient();
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [useMkmMitigation, setUseMkmMitigation] = useState(false);

  const notifQuery = useInfiniteQuery(
    ["mkm-notifications-broken"],
    ({ pageParam = 1 }) => fetchNotificationsPage(pageParam),
    {
      getNextPageParam: (lastPage) => lastPage.nextPage ?? undefined,
      refetchInterval: useMkmMitigation
        ? popoverOpen
          ? false
          : MKM_POLL_INTERVAL_MS
        : MKM_POLL_INTERVAL_MS,
    },
  );

  const pages = notifQuery.data?.pages ?? [];
  const unreadCount = pages[0]?.unreadCount ?? 0;

  React.useEffect(() => {
    onPagesLoadedChange(pages.length);
  }, [pages.length, onPagesLoadedChange]);

  const handlePopoverOpenChange = useCallback(
    (nextOpen: boolean) => {
      setPopoverOpen(nextOpen);
      if (useMkmMitigation && !nextOpen) {
        queryClient.setQueryData<{
          pages: NotificationPage[];
          pageParams: unknown[];
        }>(["mkm-notifications-broken"], (old) => {
          if (!old || old.pages.length <= 1) return old;
          return {
            pages: old.pages.slice(0, 1),
            pageParams: old.pageParams.slice(0, 1),
          };
        });
      }
    },
    [queryClient, useMkmMitigation],
  );

  const handleLoadAllPages = useCallback(async () => {
    for (let i = pages.length; i < TOTAL_PAGES; i += 1) {
      await notifQuery.fetchNextPage();
    }
  }, [pages.length, notifQuery]);

  const pollStatusLabel = notifQuery.isFetching
    ? "Polling..."
    : useMkmMitigation && popoverOpen
      ? "Paused (Popover Open)"
      : "Idle";

  return (
    <div className="space-y-3 rounded-lg border border-rose-500/40 bg-zinc-900/90 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-zinc-100">
            MKM HeaderMenu (Broken: useInfiniteQuery di Root)
          </span>
          <RenderCounter label="HeaderMenu Root" />
          <Tag
            color={
              notifQuery.isFetching
                ? "processing"
                : useMkmMitigation && popoverOpen
                  ? "warning"
                  : "default"
            }
          >
            {pollStatusLabel}
          </Tag>
        </div>

        <Space wrap>
          <label className="flex cursor-pointer items-center gap-1.5 rounded border border-zinc-700/80 bg-zinc-950/60 px-2 py-1 text-xs text-zinc-300">
            <Switch
              size="small"
              checked={useMkmMitigation}
              onChange={setUseMkmMitigation}
            />
            <span>Mitigasi MKM (!openPopover + slice 1)</span>
          </label>

          <Button
            size="small"
            onClick={handleLoadAllPages}
            disabled={pages.length >= TOTAL_PAGES || notifQuery.isFetchingNextPage}
          >
            {pages.length >= TOTAL_PAGES
              ? `3 Pages Cached (${pages.length}/${TOTAL_PAGES})`
              : `Load Pages 1–3 (Saat ini: ${pages.length})`}
          </Button>

          <Popover
            open={popoverOpen}
            onOpenChange={handlePopoverOpenChange}
            trigger="click"
            placement="bottomRight"
            content={
              <NotificationPopoverBody
                pages={pages}
                isLoading={notifQuery.isLoading}
                isFetchingNextPage={notifQuery.isFetchingNextPage}
                hasNextPage={Boolean(notifQuery.hasNextPage)}
                onLoadMore={() => notifQuery.fetchNextPage()}
              />
            }
          >
            <Badge count={unreadCount} size="small">
              <Button size="small" icon={<BellOutlined />}>
                Notifikasi
              </Button>
            </Badge>
          </Popover>
        </Space>
      </div>

      <HeaderNavList activeKey={activeNav} onSelect={onSelectNav} />
      <HeaderSearchAndProfile />
    </div>
  );
}

/**
 * OPTIMIZED LEAF 1:
 * Hanya poll endpoint count yang ringan via useQuery.
 * Terisolasi di leaf component -> HeaderMenu & NavMenu tidak pernah re-render.
 */
function OptimizedNotificationPopoverContent({
  open,
  onPagesLoadedChange,
}: {
  open: boolean;
  onPagesLoadedChange: (count: number) => void;
}) {
  const listQuery = useInfiniteQuery(
    ["mkm-notifications-opt-list"],
    ({ pageParam = 1 }) => fetchNotificationsPage(pageParam),
    {
      enabled: open,
      getNextPageParam: (lastPage) => lastPage.nextPage ?? undefined,
      staleTime: 10_000,
    },
  );

  const pages = listQuery.data?.pages ?? [];

  React.useEffect(() => {
    onPagesLoadedChange(pages.length);
  }, [pages.length, onPagesLoadedChange]);

  return (
    <NotificationPopoverBody
      pages={pages}
      isLoading={listQuery.isLoading}
      isFetchingNextPage={listQuery.isFetchingNextPage}
      hasNextPage={Boolean(listQuery.hasNextPage)}
      onLoadMore={() => listQuery.fetchNextPage()}
    />
  );
}

function OptimizedNotificationBell({
  onPagesLoadedChange,
}: {
  onPagesLoadedChange: (count: number) => void;
}) {
  const [popoverOpen, setPopoverOpen] = useState(false);

  const countQuery = useQuery(
    ["mkm-notifications-opt-count"],
    fetchUnreadCount,
    {
      refetchInterval: MKM_POLL_INTERVAL_MS,
    },
  );

  return (
    <Space>
      <RenderCounter label="NotificationBell Leaf" />
      <Tag color={countQuery.isFetching ? "processing" : "default"}>
        {countQuery.isFetching ? "Polling Count..." : "Idle"}
      </Tag>
      <Popover
        open={popoverOpen}
        onOpenChange={setPopoverOpen}
        trigger="click"
        placement="bottomRight"
        destroyTooltipOnHide
        content={
          <OptimizedNotificationPopoverContent
            open={popoverOpen}
            onPagesLoadedChange={onPagesLoadedChange}
          />
        }
      >
        <Badge count={countQuery.data?.unreadCount ?? 0} size="small">
          <Button size="small" icon={<BellOutlined />}>
            Notifikasi
          </Button>
        </Badge>
      </Popover>
    </Space>
  );
}

/**
 * OPTIMIZED MODE:
 * - HeaderMenu bebas dari hook polling.
 * - Polling count diisolasi ke <OptimizedNotificationBell />.
 * - useInfiniteQuery hanya aktif saat popover dibuka.
 */
function OptimizedHeaderMenu({
  activeNav,
  onSelectNav,
  onPagesLoadedChange,
}: {
  activeNav: string;
  onSelectNav: (key: string) => void;
  onPagesLoadedChange: (count: number) => void;
}) {
  return (
    <div className="space-y-3 rounded-lg border border-emerald-500/40 bg-zinc-900/90 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-zinc-100">
            MKM HeaderMenu (Optimized: Leaf Isolation + Count Query)
          </span>
          <RenderCounter label="HeaderMenu Root" />
        </div>

        <OptimizedNotificationBell onPagesLoadedChange={onPagesLoadedChange} />
      </div>

      <MemoHeaderNavList activeKey={activeNav} onSelect={onSelectNav} />
      <MemoHeaderSearchAndProfile />
    </div>
  );
}

const MemoOptimizedHeaderMenu = React.memo(OptimizedHeaderMenu);

function PollingLabWorkspace({
  mode,
  setMode,
  onResetAll,
}: {
  mode: ExperimentMode;
  setMode: (mode: ExperimentMode) => void;
  onResetAll: () => void;
}) {
  const queryClient = useQueryClient();
  const [activeNav, setActiveNav] = useState("po-list");
  const [pagesLoaded, setPagesLoaded] = useState(0);
  const [isBursting, setIsBursting] = useState(false);

  const metrics = useSyncExternalStore(
    subscribePollingMetrics,
    getPollingMetricsSnapshot,
    getPollingMetricsSnapshot,
  );
  const { snapshots, recordSnapshot, clearSnapshots } =
    useLabComparison("exp-05");

  const getCurrentMetrics = (): LabMetricItem[] => [
    {
      label: "API Requests",
      value: metrics.totalRequests,
      numericValue: metrics.totalRequests,
    },
    {
      label: "Page Requests",
      value: metrics.pageRequests,
      numericValue: metrics.pageRequests,
    },
    {
      label: "Count Requests",
      value: metrics.countRequests,
      numericValue: metrics.countRequests,
    },
  ];

  const handleModeChange = (nextMode: ExperimentMode) => {
    if (nextMode !== mode && metrics.totalRequests > 0) {
      recordSnapshot(mode, getCurrentMetrics());
    }
    setMode(nextMode);
  };

  const handleSimulateFivePolls = useCallback(async () => {
    setIsBursting(true);
    try {
      const targetKey =
        mode === "broken"
          ? ["mkm-notifications-broken"]
          : ["mkm-notifications-opt-count"];
      for (let i = 0; i < 5; i += 1) {
        await queryClient.refetchQueries({ queryKey: targetKey, exact: true });
      }
    } finally {
      setIsBursting(false);
    }
  }, [mode, queryClient]);

  return (
    <div className="space-y-5">
      <LabModeToggle
        mode={mode}
        onChange={handleModeChange}
        brokenLabel="Broken Mode (useInfiniteQuery di HeaderMenu)"
        optimizedLabel="Optimized Mode (Leaf Isolation + Count Query)"
        brokenHint="Polling notifikasi setiap 3 detik di root HeaderMenu memaksa seluruh menu navigasi dan profil ikut re-render dan me-refetch semua halaman infinite."
        optimizedHint="Polling dipindah ke leaf NotificationBell dengan query count ringan, sehingga HeaderMenu Root, NavMenu Items, dan Search & Profile tetap 1x."
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="primary"
              ghost
              loading={isBursting}
              onClick={handleSimulateFivePolls}
            >
              Simulate 5x Poll Cycles
            </Button>
            <Button onClick={onResetAll}>Reset Metrics &amp; Counters</Button>
          </div>
        }
      />

      <LabChecklist
        steps={[
          "Di Broken Mode, klik Load Pages 1–3 lalu klik Simulate 5x Poll Cycles.",
          "Lihat HeaderMenu Root, NavMenu Items, dan Infinite Page Requests yang melonjak 3x per poll.",
          "Pindah ke Optimized Mode, klik Reset Metrics & Counters, lalu klik Simulate 5x Poll Cycles.",
        ]}
        targetNote="Di Optimized Mode, HeaderMenu Root dan NavMenu Items tetap 1x; hanya NotificationBell Leaf yang update dengan count query ringan."
      />

      <LabComparisonStrip
        mode={mode}
        snapshots={snapshots}
        onRecordCurrent={() => recordSnapshot(mode, getCurrentMetrics())}
        onClear={clearSnapshots}
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-3">
          <div className="text-xs text-zinc-400">Total API Requests</div>
          <div className="mt-1 text-2xl font-semibold text-zinc-100">
            {metrics.totalRequests}
          </div>
        </div>
        <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-3">
          <div className="text-xs text-zinc-400">
            Infinite Page Requests
          </div>
          <div className="mt-1 text-2xl font-semibold text-amber-400">
            {metrics.pageRequests}
          </div>
        </div>
        <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-3">
          <div className="text-xs text-zinc-400">Lightweight Count Requests</div>
          <div className="mt-1 text-2xl font-semibold text-emerald-400">
            {metrics.countRequests}
          </div>
        </div>
        <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-3">
          <div className="text-xs text-zinc-400">
            Cached Infinite Pages / Last Poll
          </div>
          <div className="mt-1 text-sm font-medium text-zinc-200">
            {pagesLoaded} page • {metrics.lastUpdatedAt ?? "-"}
          </div>
        </div>
      </div>

      {mode === "broken" ? (
        <BrokenHeaderMenu
          activeNav={activeNav}
          onSelectNav={setActiveNav}
          onPagesLoadedChange={setPagesLoaded}
        />
      ) : (
        <MemoOptimizedHeaderMenu
          activeNav={activeNav}
          onSelectNav={setActiveNav}
          onPagesLoadedChange={setPagesLoaded}
        />
      )}

      <LabDetailsAccordion title="Catatan Teknis: Isolasi Polling dari App Shell (HeaderMenu)">
        <p>
          Pada kasus nyata <code>HeaderMenu</code>, <code>useInfiniteQuery</code>{" "}
          dengan <code>refetchInterval: 3000</code> di root menyebabkan seluruh
          header ikut re-render dan seluruh page yang pernah dibuka ikut
          di-refetch ulang. Memindahkan polling ke komponen daun{" "}
          <code>NotificationBell</code> dengan endpoint count ringan menjaga
          app shell tetap diam.
        </p>
      </LabDetailsAccordion>
    </div>
  );
}

export function PollingIsolationLab() {
  const [mode, setMode] = useState<ExperimentMode>("broken");
  const [sessionId, setSessionId] = useState(0);
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    setIsDark(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setIsDark(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const queryClient = useMemo(
    () => createLabQueryClient(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mode, sessionId],
  );

  const handleModeChange = useCallback((nextMode: ExperimentMode) => {
    resetPollingMetrics();
    setMode(nextMode);
  }, []);

  const handleResetAll = useCallback(() => {
    resetPollingMetrics();
    setSessionId((prev) => prev + 1);
  }, []);

  return (
    <ConfigProvider
      theme={{
        algorithm: isDark ? theme.darkAlgorithm : theme.defaultAlgorithm,
      }}
    >
      <QueryClientProvider client={queryClient}>
        <PollingLabWorkspace
          key={`${mode}-${sessionId}`}
          mode={mode}
          setMode={handleModeChange}
          onResetAll={handleResetAll}
        />
      </QueryClientProvider>
    </ConfigProvider>
  );
}
