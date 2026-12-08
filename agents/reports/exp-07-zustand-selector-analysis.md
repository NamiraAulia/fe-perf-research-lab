# Engineering Analysis Report: Lab 7 — Zustand Store Subscription & Selector Granularity

**Target Audit:** MKM Global App Shell & Workspace Context (`HeaderMenu`, `SessionTimeout`, `LoginContainer`, `PlantRoleSummary`, `EDeliveryNote`)  
**Lab Reference:** `/exp/07-zustand-selector` (`src/experiments/07-zustand-selector/ZustandSelectorLab.tsx`, `src/experiments/07-zustand-selector/store.ts`)

---

## 1. Akar Masalah di MKM Codebase

Pada aplikasi dengan store global Zustand yang menggabungkan state autentikasi (`authSlice`) dan state workspace dinamis (`activePlant`, `sidebarCollapsed`, `selectedPeriod`, `unreadAlertCount`), re-render berlebih muncul dari tiga pola:

1. **Whole-store subscription (`useAppStore()`):**
   Memanggil `useAppStore()` tanpa selector (misalnya hanya untuk mengambil action `logOut`) men-subscribe komponen ke **seluruh objek root state**. Setiap pemanggilan `set(...)` mengganti referensi root state, sehingga seluruh pemanggil `useAppStore()`—termasuk `SessionTimeout` yang hanya butuh `logOut()`—ikut re-render meskipun field yang dipakai tidak berubah.
2. **Inline object selector tanpa `useShallow`:**
   Selector `s => ({ activePlant: s.activePlant, userType: s.userType })` selalu mengembalikan **referensi objek baru** (`{}`) di setiap evaluasi. Di Zustand v4 hal ini memicu re-render berlebih setiap ada perubahan state apa pun di store; di Zustand v5 / React 18+ `useSyncExternalStore`, selector tanpa `useShallow` berisiko memicu warning/loop *getSnapshot* karena `Object.is(prev, next)` selalu `false`.
3. **Parent subscription cascade:**
   Jika parent shell ikut men-subscribe state dinamis (seperti `unreadAlertCount` untuk toolbar) dan child-nya tidak diisolasi (`React.memo` atau memisahkan wrapper `WorkspaceToolbar`), child tetap ikut re-render saat parent re-render meskipun selector Zustand di child sudah atomic.

### Contoh Case dari Kode (`ZustandSelectorLab.tsx`)

- **Broken Mode:**
  ```tsx
  // Anti-pattern 1: Whole-store subscription hanya untuk action
  const { actions } = useAppStore();

  // Anti-pattern 2: Inline object selector tanpa useShallow
  const { activePlant, userType } = useBrokenObjectSelector((s) => ({
    activePlant: s.activePlant,
    userType: s.userType,
  }));
  ```
- **Optimized Mode:**
  ```tsx
  // Action-only: referensi actions statis -> 0 re-render
  const { logOut } = useAppStore((s) => s.actions);

  // Multi-field selector dengan useShallow
  const { activePlant, userType } = useAppStore(
    useShallow((s) => ({
      activePlant: s.activePlant,
      userType: s.userType,
    })),
  );
  ```

---

## 2. Validasi Empiris di `fe-perf-research-lab`

### A. Hasil Build (`next build` — Next.js `14.2.35`)

| Metrik | Hasil `next build` |
|---|---|
| Route Size (`/exp/07-zustand-selector`) | `4.86 kB` |
| First Load JS | `210 kB` (`shared by all: 86.1 kB`) |
| TypeScript (`npx tsc --noEmit`) | `0` error |
| ESLint (`npm run lint`) | `0` warning / `0` error |

### B. Perbandingan Perilaku Render (`Simulasi Burst (10x Update)`)

Dari kondisi awal **`6x`** (`1x` per komponen), React 18 mem-batch 10 `set` sinkron dalam `for` loop menjadi `+1` render per subscriber:

| Komponen | Broken Mode (`useAppStore()` / Unstable Object) | Optimized Mode (Atomic + `useShallow` + `actions`) | Keterangan |
|---|---|---|---|
| `WorkspaceToolbar` | `2x` (`+1`) | `2x` (`+1`) | Memang subscribe `unreadAlertCount` |
| `HeaderMenu` | `2x` (`+1`) | **`1x`** (diam) | Hanya subscribe `userName`, `isAuthenticated`, `actions` |
| `SessionTimeout` (Action-only) | `2x` (`+1`) | **`1x`** (0 re-render) | Hanya subscribe `s.actions` yang referensinya statis |
| `LoginContainer` | `2x` (`+1`) | **`1x`** (diam) | Hanya subscribe `isAuthenticated`, `userType`, `actions` |
| `PlantRoleSummary` | `2x` (`+1`) | **`1x`** (diam) | Menggunakan `useShallow` pada `{ activePlant, userType }` |
| `EDeliveryNote` (Control group) | **`1x`** | **`1x`** | Sudah memakai atomic selector `s => s.userType` |
| **Total Renders (6 komponen)** | **`11x`** | **`7x`** | **`-36.4%`** (`11 → 7`) saat update state non-terkait |
| Chrome DevTools `INP` (`localhost:3000`) | `43 ms` (`CLS: 0`) | **`37 ms`** (`CLS: 0`) | Turun `6 ms` (**`-14.0%`**) saat interaksi |
| Chrome DevTools `Scripting` (`localhost:3000`) | `37 ms` | **`26 ms`** | Turun `11 ms` (**`-29.7%`**) |

---

## 3. Konteks Auth `mkm-web` & Rekomendasi Remediasi

1. **Isolasi Komponen Action-Only dengan `s => s.actions`:**
   - Pada `HeaderMenu` dan `SessionTimeout`, pastikan hanya mengambil `actions` dari objek `actions` statis yang didefinisikan sekali saat inisialisasi `create(...)` (atau gunakan `useAppStore.getState().actions` untuk event handler statis) dan jangan pernah menimpa `actions` saat `set(...)`.
2. **Gunakan Atomic Selector atau `useShallow`:**
   - Untuk 1 field, gunakan atomic selector (`useAppStore((s) => s.userType)`). Untuk multi-field dalam satu selector objek/tuple, wajib bungkus dengan `useShallow(...)`.
3. **Relevansi saat *Silent Token Refresh* (`401` di `interceptor.ts` `mkm-web`):**
   - Ketika `POST /Token/Refresh/${state.refreshToken}` berhasil dan `setToken(...)` memperbarui `token`, `refreshToken`, `actor`, `permissions`, `userType`, dan `id` di background, selector granular memastikan komponen yang tidak bergantung pada field tersebut tetap diam (0 re-render).
