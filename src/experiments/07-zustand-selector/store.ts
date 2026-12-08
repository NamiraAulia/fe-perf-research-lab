import { useRef } from "react";
import { create } from "zustand";

export type UserType = "Vendor" | "Buyer" | "Admin";
export type PlantName =
  | "Plant 1 - Karawang"
  | "Plant 2 - Cikarang"
  | "Plant 3 - Sunter";
export type PeriodCode = "2026-Q1" | "2026-Q2" | "2026-Q3" | "2026-Q4";

export interface AppStoreActions {
  setActivePlant: (plant: PlantName) => void;
  toggleSidebar: () => void;
  setSelectedPeriod: (period: PeriodCode) => void;
  bumpAlertCount: () => void;
  setUserType: (userType: UserType) => void;
  logIn: () => void;
  logOut: () => void;
  resetStore: () => void;
}

export interface AppStoreState {
  // Auth slice (jarang berubah)
  userType: UserType;
  userName: string;
  isAuthenticated: boolean;

  // Dynamic workspace slice (sering berubah)
  activePlant: PlantName;
  sidebarCollapsed: boolean;
  selectedPeriod: PeriodCode;
  unreadAlertCount: number;

  // Grouped stable actions reference
  actions: AppStoreActions;
}

const INITIAL_DATA = {
  userType: "Vendor" as UserType,
  userName: "PT Mitra Karya Mandiri",
  isAuthenticated: true,
  activePlant: "Plant 1 - Karawang" as PlantName,
  sidebarCollapsed: false,
  selectedPeriod: "2026-Q2" as PeriodCode,
  unreadAlertCount: 3,
};

export const useAppStore = create<AppStoreState>((set) => ({
  ...INITIAL_DATA,
  actions: {
    setActivePlant: (activePlant) => set({ activePlant }),
    toggleSidebar: () =>
      set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
    setSelectedPeriod: (selectedPeriod) => set({ selectedPeriod }),
    bumpAlertCount: () =>
      set((state) => ({ unreadAlertCount: state.unreadAlertCount + 1 })),
    setUserType: (userType) => set({ userType }),
    logIn: () => set({ isAuthenticated: true }),
    logOut: () => set({ isAuthenticated: false }),
    resetStore: () => set({ ...INITIAL_DATA }),
  },
}));

/**
 * Helper for Broken Mode to safely demonstrate an un-memoized inline object
 * selector (`useStore(s => ({ a: s.a, b: s.b }))` without `useShallow`)
 * in React 18 `useSyncExternalStore`:
 * - Subscribes to the store, runs `selector(state)` only when `state` changes,
 *   and returns a new object reference when `state` updates (even if the
 *   picked fields did not change), triggering a needless re-render without
 *   causing React 18's infinite-getSnapshot loop.
 */
export function useBrokenObjectSelector<T>(
  selector: (state: AppStoreState) => T,
): T {
  const lastStateRef = useRef<AppStoreState | null>(null);
  const lastSliceRef = useRef<T | null>(null);

  return useAppStore((state) => {
    if (lastStateRef.current === state && lastSliceRef.current !== null) {
      return lastSliceRef.current;
    }
    lastStateRef.current = state;
    lastSliceRef.current = selector(state);
    return lastSliceRef.current;
  });
}
