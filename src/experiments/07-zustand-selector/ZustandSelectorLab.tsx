import React, { useEffect, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import {
  Button,
  ConfigProvider,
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
  PeriodCode,
  PlantName,
  useAppStore,
  useBrokenObjectSelector,
  UserType,
} from "./store";

export type ExperimentMode = "broken" | "optimized";

const PLANT_OPTIONS: { label: string; value: PlantName }[] = [
  { label: "Plant 1 - Karawang", value: "Plant 1 - Karawang" },
  { label: "Plant 2 - Cikarang", value: "Plant 2 - Cikarang" },
  { label: "Plant 3 - Sunter", value: "Plant 3 - Sunter" },
];

const PERIOD_OPTIONS: { label: string; value: PeriodCode }[] = [
  { label: "2026-Q1", value: "2026-Q1" },
  { label: "2026-Q2", value: "2026-Q2" },
  { label: "2026-Q3", value: "2026-Q3" },
  { label: "2026-Q4", value: "2026-Q4" },
];

const USER_TYPE_OPTIONS: { label: string; value: UserType }[] = [
  { label: "Vendor", value: "Vendor" },
  { label: "Buyer", value: "Buyer" },
  { label: "Admin", value: "Admin" },
];

// ============================================================================
// SHARED PRESENTATIONAL CARDS (Zero Business Logic Mutation)
// ============================================================================

function HeaderMenuView({
  userName,
  isAuthenticated,
  onLogOut,
  onLogIn,
  selectorNote,
}: {
  userName: string;
  isAuthenticated: boolean;
  onLogOut: () => void;
  onLogIn: () => void;
  selectorNote: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
            HeaderMenu.tsx
          </h3>
          <p className="text-xs text-slate-600 dark:text-zinc-400">{selectorNote}</p>
        </div>
        <RenderCounter label="HeaderMenu" />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
        <div className="flex items-center gap-2">
          <span className="text-slate-700 font-medium dark:text-zinc-300">{userName}</span>
          <Tag color={isAuthenticated ? "green" : "red"}>
            {isAuthenticated ? "Signed In" : "Signed Out"}
          </Tag>
        </div>
        {isAuthenticated ? (
          <Button size="small" danger onClick={onLogOut}>
            Log Out
          </Button>
        ) : (
          <Button size="small" type="primary" onClick={onLogIn}>
            Log In
          </Button>
        )}
      </div>
    </div>
  );
}

function SessionTimeoutView({
  onForceLogOut,
  selectorNote,
}: {
  onForceLogOut: () => void;
  selectorNote: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
            SessionTimeout.tsx (Action-Only)
          </h3>
          <p className="text-xs text-slate-600 dark:text-zinc-400">{selectorNote}</p>
        </div>
        <RenderCounter label="SessionTimeout" />
      </div>
      <div className="flex items-center justify-between pt-1 text-xs text-slate-600 dark:text-zinc-400">
        <span>Hanya membutuhkan action <code>logOut()</code> saat idle.</span>
        <Button size="small" onClick={onForceLogOut}>
          Expire Session
        </Button>
      </div>
    </div>
  );
}

function LoginContainerView({
  isAuthenticated,
  userType,
  onSetUserType,
  onLogIn,
  selectorNote,
}: {
  isAuthenticated: boolean;
  userType: UserType;
  onSetUserType: (t: UserType) => void;
  onLogIn: () => void;
  selectorNote: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
            LoginContainer.tsx
          </h3>
          <p className="text-xs text-slate-600 dark:text-zinc-400">{selectorNote}</p>
        </div>
        <RenderCounter label="LoginContainer" />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
        <Space size="small">
          <span className="text-zinc-400">Role:</span>
          <Select
            size="small"
            value={userType}
            options={USER_TYPE_OPTIONS}
            onChange={onSetUserType}
            style={{ width: 110 }}
          />
        </Space>
        <Button
          size="small"
          type="primary"
          disabled={isAuthenticated}
          onClick={onLogIn}
        >
          {isAuthenticated ? "Session Active" : "Re-Authenticate"}
        </Button>
      </div>
    </div>
  );
}

function PlantRoleSummaryView({
  activePlant,
  userType,
  selectorNote,
}: {
  activePlant: PlantName;
  userType: UserType;
  selectorNote: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
            PlantRoleSummary.tsx (Multi-Field Selector)
          </h3>
          <p className="text-xs text-slate-600 dark:text-zinc-400">{selectorNote}</p>
        </div>
        <RenderCounter label="PlantRoleSummary" />
      </div>
      <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-zinc-300">
        <Tag color="blue">{activePlant}</Tag>
        <Tag color="purple">{userType}</Tag>
      </div>
    </div>
  );
}

function EDeliveryNoteView({
  userType,
  selectorNote,
}: {
  userType: UserType;
  selectorNote: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
            EDeliveryNote.tsx (Control Group)
          </h3>
          <p className="text-xs text-slate-600 dark:text-zinc-400">{selectorNote}</p>
        </div>
        <RenderCounter label="EDeliveryNote" />
      </div>
      <div className="pt-1 text-xs text-zinc-300">
        Active portal view: <strong className="text-sky-700 dark:text-sky-300">{userType}</strong>{" "}
        e-Delivery Note
      </div>
    </div>
  );
}

function WorkspaceToolbar({
  activePlant,
  sidebarCollapsed,
  selectedPeriod,
  unreadAlertCount,
  onSetPlant,
  onToggleSidebar,
  onSetPeriod,
  onBumpAlert,
  onBurstUpdates,
  onResetStore,
}: {
  activePlant: PlantName;
  sidebarCollapsed: boolean;
  selectedPeriod: PeriodCode;
  unreadAlertCount: number;
  onSetPlant: (p: PlantName) => void;
  onToggleSidebar: () => void;
  onSetPeriod: (p: PeriodCode) => void;
  onBumpAlert: () => void;
  onBurstUpdates: () => void;
  onResetStore: () => void;
}) {
  return (
    <div className="rounded-lg border border-sky-500/30 bg-sky-500/5 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-sky-700 dark:text-sky-300">
            Dynamic Workspace Controls (Global Store Mutators)
          </h3>
          <p className="text-xs text-slate-600 dark:text-zinc-400">
            Ubah state dinamis di bawah ini untuk menguji komponen mana yang ikut
            re-render.
          </p>
        </div>
        <RenderCounter label="WorkspaceToolbar" />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Space size="small">
          <span className="text-xs text-slate-600 dark:text-zinc-400">Plant:</span>
          <Select
            size="small"
            value={activePlant}
            options={PLANT_OPTIONS}
            onChange={onSetPlant}
            style={{ width: 170 }}
          />
        </Space>

        <Space size="small">
          <span className="text-xs text-slate-600 dark:text-zinc-400">Period:</span>
          <Select
            size="small"
            value={selectedPeriod}
            options={PERIOD_OPTIONS}
            onChange={onSetPeriod}
            style={{ width: 105 }}
          />
        </Space>

        <Button size="small" onClick={onToggleSidebar}>
          Sidebar: {sidebarCollapsed ? "Collapsed" : "Expanded"}
        </Button>

        <Button size="small" onClick={onBumpAlert}>
          Unread Alerts: {unreadAlertCount} (+1)
        </Button>

        <Button size="small" type="primary" onClick={onBurstUpdates}>
          Simulasi Burst (10x Update)
        </Button>

        <Button size="small" onClick={onResetStore}>
          Reset Store
        </Button>
      </div>
    </div>
  );
}

// ============================================================================
// BROKEN MODE (Whole-store useAppStore() + Unstable inline object selector)
// ============================================================================

function BrokenHeaderMenu() {
  // Anti-pattern 1: Whole-store subscription without selector
  const { userName, isAuthenticated, actions } = useAppStore();
  return (
    <HeaderMenuView
      userName={userName}
      isAuthenticated={isAuthenticated}
      onLogOut={actions.logOut}
      onLogIn={actions.logIn}
      selectorNote="useAppStore() tanpa selector (subscribe ke seluruh store)"
    />
  );
}

function BrokenSessionTimeout() {
  // Anti-pattern 1: Whole-store subscription just to read actions.logOut
  const { actions } = useAppStore();
  return (
    <SessionTimeoutView
      onForceLogOut={actions.logOut}
      selectorNote="useAppStore() tanpa selector hanya untuk mengambil logOut"
    />
  );
}

function BrokenLoginContainer() {
  // Anti-pattern 1: Whole-store subscription
  const { isAuthenticated, userType, actions } = useAppStore();
  return (
    <LoginContainerView
      isAuthenticated={isAuthenticated}
      userType={userType}
      onSetUserType={actions.setUserType}
      onLogIn={actions.logIn}
      selectorNote="useAppStore() tanpa selector (ikut re-render saat alert/sidebar berubah)"
    />
  );
}

function BrokenPlantRoleSummary() {
  // Anti-pattern 2: Inline object selector without useShallow
  const { activePlant, userType } = useBrokenObjectSelector((s) => ({
    activePlant: s.activePlant,
    userType: s.userType,
  }));
  return (
    <PlantRoleSummaryView
      activePlant={activePlant}
      userType={userType}
      selectorNote="Inline object selector s => ({ activePlant, userType }) tanpa useShallow"
    />
  );
}

function BrokenEDeliveryNote() {
  // Control group: atomic selector already used in mkm-web
  const userType = useAppStore((s) => s.userType);
  return (
    <EDeliveryNoteView
      userType={userType}
      selectorNote="Sudah atomic: useAppStore((s) => s.userType)"
    />
  );
}

function BrokenWorkspaceToolbar() {
  const activePlant = useAppStore((s) => s.activePlant);
  const sidebarCollapsed = useAppStore((s) => s.sidebarCollapsed);
  const selectedPeriod = useAppStore((s) => s.selectedPeriod);
  const unreadAlertCount = useAppStore((s) => s.unreadAlertCount);
  const actions = useAppStore((s) => s.actions);

  const handleBurstUpdates = () => {
    for (let i = 0; i < 10; i++) {
      actions.bumpAlertCount();
    }
  };

  return (
    <WorkspaceToolbar
      activePlant={activePlant}
      sidebarCollapsed={sidebarCollapsed}
      selectedPeriod={selectedPeriod}
      unreadAlertCount={unreadAlertCount}
      onSetPlant={actions.setActivePlant}
      onToggleSidebar={actions.toggleSidebar}
      onSetPeriod={actions.setSelectedPeriod}
      onBumpAlert={actions.bumpAlertCount}
      onBurstUpdates={handleBurstUpdates}
      onResetStore={actions.resetStore}
    />
  );
}

function BrokenWorkspaceShell() {
  return (
    <div className="space-y-4">
      <BrokenWorkspaceToolbar />

      <div className="grid gap-3 md:grid-cols-2">
        <BrokenHeaderMenu />
        <BrokenSessionTimeout />
        <BrokenLoginContainer />
        <BrokenPlantRoleSummary />
        <BrokenEDeliveryNote />
      </div>
    </div>
  );
}

// ============================================================================
// OPTIMIZED MODE (Atomic selectors + useShallow + Stable actions slice)
// ============================================================================

function OptimizedHeaderMenu() {
  const userName = useAppStore((s) => s.userName);
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const { logOut, logIn } = useAppStore((s) => s.actions);

  return (
    <HeaderMenuView
      userName={userName}
      isAuthenticated={isAuthenticated}
      onLogOut={logOut}
      onLogIn={logIn}
      selectorNote="Atomic selector (userName, isAuthenticated) + stable actions"
    />
  );
}

function OptimizedSessionTimeout() {
  // Action-only: actions object reference never changes -> 0 re-renders
  const { logOut } = useAppStore((s) => s.actions);

  return (
    <SessionTimeoutView
      onForceLogOut={logOut}
      selectorNote="Hanya subscribe s.actions (referensi statis -> 0 re-render)"
    />
  );
}

function OptimizedLoginContainer() {
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const userType = useAppStore((s) => s.userType);
  const { setUserType, logIn } = useAppStore((s) => s.actions);

  return (
    <LoginContainerView
      isAuthenticated={isAuthenticated}
      userType={userType}
      onSetUserType={setUserType}
      onLogIn={logIn}
      selectorNote="Atomic selector (isAuthenticated, userType) + stable actions"
    />
  );
}

function OptimizedPlantRoleSummary() {
  // Multi-field selector stabilized with useShallow
  const { activePlant, userType } = useAppStore(
    useShallow((s) => ({
      activePlant: s.activePlant,
      userType: s.userType,
    })),
  );

  return (
    <PlantRoleSummaryView
      activePlant={activePlant}
      userType={userType}
      selectorNote="useShallow((s) => ({ activePlant, userType })) — stabil saat state lain berubah"
    />
  );
}

function OptimizedEDeliveryNote() {
  const userType = useAppStore((s) => s.userType);
  return (
    <EDeliveryNoteView
      userType={userType}
      selectorNote="Atomic selector: useAppStore((s) => s.userType)"
    />
  );
}

function OptimizedWorkspaceToolbar() {
  const { activePlant, sidebarCollapsed, selectedPeriod, unreadAlertCount } =
    useAppStore(
      useShallow((s) => ({
        activePlant: s.activePlant,
        sidebarCollapsed: s.sidebarCollapsed,
        selectedPeriod: s.selectedPeriod,
        unreadAlertCount: s.unreadAlertCount,
      })),
    );
  const actions = useAppStore((s) => s.actions);

  const handleBurstUpdates = () => {
    for (let i = 0; i < 10; i++) {
      actions.bumpAlertCount();
    }
  };

  return (
    <WorkspaceToolbar
      activePlant={activePlant}
      sidebarCollapsed={sidebarCollapsed}
      selectedPeriod={selectedPeriod}
      unreadAlertCount={unreadAlertCount}
      onSetPlant={actions.setActivePlant}
      onToggleSidebar={actions.toggleSidebar}
      onSetPeriod={actions.setSelectedPeriod}
      onBumpAlert={actions.bumpAlertCount}
      onBurstUpdates={handleBurstUpdates}
      onResetStore={actions.resetStore}
    />
  );
}

function OptimizedWorkspaceShell() {
  return (
    <div className="space-y-4">
      <OptimizedWorkspaceToolbar />

      <div className="grid gap-3 md:grid-cols-2">
        <OptimizedHeaderMenu />
        <OptimizedSessionTimeout />
        <OptimizedLoginContainer />
        <OptimizedPlantRoleSummary />
        <OptimizedEDeliveryNote />
      </div>
    </div>
  );
}

const MemoBrokenWorkspaceShell = React.memo(BrokenWorkspaceShell);
const MemoOptimizedWorkspaceShell = React.memo(OptimizedWorkspaceShell);

// ============================================================================
// MAIN LAB WRAPPER
// ============================================================================

export function ZustandSelectorLab() {
  const [mode, setMode] = useState<ExperimentMode>("broken");
  const [sessionKey, setSessionKey] = useState(0);
  const [isDark, setIsDark] = useState(false);
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const totalRendersRef = React.useRef<HTMLElement | null>(null);
  const { snapshots, recordSnapshot, clearSnapshots } =
    useLabComparison("exp-07");

  const getCurrentMetrics = (): LabMetricItem[] => {
    const counts = readRenderCounters(containerRef.current);
    const totalRenders = Object.values(counts).reduce((sum, n) => sum + n, 0);
    const sessionTimeout = counts["SessionTimeout"] ?? 0;
    const headerMenu = counts["HeaderMenu"] ?? 0;
    return [
      {
        label: "Total Renders",
        value: `${totalRenders}x`,
        numericValue: totalRenders,
      },
      {
        label: "HeaderMenu",
        value: `${headerMenu}x`,
        numericValue: headerMenu,
      },
      {
        label: "SessionTimeout",
        value: `${sessionTimeout}x`,
        numericValue: sessionTimeout,
      },
    ];
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const syncTotalRenders = () => {
      if (!totalRendersRef.current) return;
      const counts = readRenderCounters(container);
      const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
      const nextText = `${total}x`;
      if (totalRendersRef.current.textContent !== nextText) {
        totalRendersRef.current.textContent = nextText;
      }
    };

    syncTotalRenders();

    const observer = new MutationObserver(syncTotalRenders);
    observer.observe(container, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    setIsDark(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setIsDark(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const handleModeChange = (nextMode: ExperimentMode) => {
    if (nextMode !== mode) {
      const counts = readRenderCounters(containerRef.current);
      if (Object.keys(counts).length > 0) {
        recordSnapshot(mode, getCurrentMetrics());
      }
    }
    useAppStore.getState().actions.resetStore();
    setMode(nextMode);
    setSessionKey((k) => k + 1);
  };

  const handleResetCounters = () => {
    useAppStore.getState().actions.resetStore();
    setSessionKey((k) => k + 1);
  };

  return (
    <ConfigProvider
      theme={{
        algorithm: isDark ? theme.darkAlgorithm : theme.defaultAlgorithm,
      }}
    >
      <div ref={containerRef} className="space-y-4">
        <LabModeToggle
          mode={mode}
          onChange={handleModeChange}
          brokenHint="Whole-store useAppStore() & inline object selector tanpa useShallow: HeaderMenu, SessionTimeout, LoginContainer, dan PlantRoleSummary ikut re-render setiap state workspace berubah."
          optimizedHint="Atomic selector + useShallow + stable actions slice: hanya komponen yang field-nya benar-benar berubah yang re-render; SessionTimeout (action-only) tetap 1x."
          rightSlot={
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 font-mono text-xs tabular-nums text-slate-800 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                <span>Total Renders:</span>
                <strong ref={totalRendersRef} className="font-semibold">
                  0x
                </strong>
              </span>
              <Button size="small" onClick={handleResetCounters}>
                Reset Render Counters
              </Button>
            </div>
          }
        />

        <LabChecklist
          steps={[
            "Pastikan di Broken Mode, lalu klik Unread Alerts (+1) atau Simulasi Burst (10x Update).",
            "Amati angka Render Counter pada HeaderMenu dan SessionTimeout yang ikut naik meski datanya tidak berubah.",
            "Pindah ke Optimized Mode, klik Simulasi Burst lagi, lalu bandingkan jumlah render-nya.",
          ]}
          targetNote="Di Optimized Mode, SessionTimeout (action-only) harus tetap 1x dan PlantRoleSummary tidak ikut re-render saat alert atau sidebar berubah."
        />

        <LabComparisonStrip
          mode={mode}
          snapshots={snapshots}
          onRecordCurrent={() => recordSnapshot(mode, getCurrentMetrics())}
          onClear={clearSnapshots}
        />

        <div key={sessionKey}>
          {mode === "broken" ? (
            <MemoBrokenWorkspaceShell />
          ) : (
            <MemoOptimizedWorkspaceShell />
          )}
        </div>

        <LabDetailsAccordion title="Catatan Teknis: Kenapa Ini Terjadi & Pola di mkm-web">
          <ul className="list-disc space-y-1.5 pl-4">
            <li>
              <strong>Whole-store subscription:</strong> Memanggil{" "}
              <code>useAppStore()</code> tanpa selector membuat komponen
              berlangganan ke seluruh object store.
            </li>
            <li>
              <strong>Unstable inline object selector:</strong>{" "}
              <code>useAppStore((s) =&gt; (&#123; a: s.a, b: s.b &#125;))</code>{" "}
              tanpa <code>useShallow</code> selalu menghasilkan referensi object
              baru di setiap update store.
            </li>
            <li>
              <strong>Solusi:</strong> Gunakan atomic selector (
              <code>useAppStore((s) =&gt; s.userType)</code>),{" "}
              <code>useShallow</code> untuk multi-field, dan pisahkan{" "}
              <code>actions</code> agar komponen action-only tidak pernah ikut
              re-render.
            </li>
          </ul>
        </LabDetailsAccordion>
      </div>
    </ConfigProvider>
  );
}
