# Case Study: Lab 7 — Zustand Store Subscription & Selector Granularity

- **Slug / Route:** `/exp/07-zustand-selector`
- **Tanggal:** 2026-12-04
- **Stack Terkait:** Next.js `14.2.35` (Pages Router), React `18`, `zustand` `^5.1.0`, `antd` `^5.29.3`
- **Domain:** Global App Shell & Workspace Context (`HeaderMenu`, `SessionTimeout`, `LoginContainer`, `PlantRoleSummary`, `EDeliveryNote`)

---

## 1. Ringkasan 10 Detik
- **Masalah:** Memanggil `useAppStore()` tanpa selector (hanya untuk mengambil action seperti `logOut`) atau memakai inline object selector tanpa `useShallow` membuat komponen ikut re-render setiap kali state dinamis lain di store (`activePlant`, `sidebarCollapsed`, `selectedPeriod`, `unreadAlertCount`) berubah.
- **Solusi:** Gunakan atomic selector (`useAppStore((s) => s.userName)`), `useShallow` untuk multi-field selector (`useAppStore(useShallow((s) => ({ activePlant: s.activePlant, userType: s.userType })))`), serta pisahkan `actions` ke objek statis (`useAppStore((s) => s.actions)`).
- **Dampak Utama:** Komponen action-only (`SessionTimeout`) dan komponen non-terkait (`HeaderMenu`, `LoginContainer`, `PlantRoleSummary`) tetap **`1x` render** (0 re-render tambahan) saat state workspace dinamis berubah.

---

## 2. Akar Masalah (Root Cause)
1. **Whole-store subscription (`useAppStore()`):**
   Tanpa selector, Zustand men-subscribe komponen ke **seluruh objek root state**. Setiap pemanggilan `set(...)` mengganti referensi root state, sehingga seluruh pemanggil `useAppStore()`—termasuk `SessionTimeout` yang hanya butuh `logOut()`—dipaksa re-render meskipun field yang mereka pakai tidak berubah.
2. **Inline object selector tanpa `useShallow`:**
   Selector seperti `s => ({ activePlant: s.activePlant, userType: s.userType })` selalu mengembalikan **referensi objek baru** (`{}`) di setiap evaluasi selector. Di Zustand v4, ini memicu re-render berlebih setiap ada perubahan state apa pun di store; di Zustand v5 / React 18+ `useSyncExternalStore`, selector tanpa `useShallow` yang tidak di-cache bahkan berisiko memicu warning/loop *getSnapshot* karena `Object.is(prev, next)` selalu `false`.
3. **Parent subscription cascade:**
   Jika parent shell ikut men-subscribe state dinamis (misalnya `unreadAlertCount` untuk toolbar) dan child-nya tidak diisolasi (`React.memo` atau memisahkan wrapper `WorkspaceToolbar`), maka child tetap ikut re-render saat parent re-render meskipun selector Zustand di child sudah atomic.

---

## 3. Bukti Empiris (`next build` & `next start`)

Hasil `npm run build` (Next.js `14.2.35`):

| Metrik | Hasil `next build` |
|---|---|
| Route Size (`/exp/07-zustand-selector`) | `4.86 kB` |
| First Load JS | `210 kB` (`shared by all: 86.1 kB`) |
| TypeScript (`npx tsc --noEmit`) | `0` error |
| ESLint (`npm run lint`) | `0` warning / `0` error |

Perbandingan perilaku render dari kondisi awal **`6x`** (`1x` per komponen) setelah **`Simulasi Burst (10x Update)`** *(React 18 otomatis mem-batch 10 `set` sinkron dalam `for` loop menjadi `+1` render per subscriber)*:

| Komponen | Broken Mode (`useAppStore()` / Unstable Object) | Optimized Mode (Atomic + `useShallow` + `actions`) | Keterangan |
|---|---|---|---|
| `WorkspaceToolbar` | `2x` (`+1`) | `2x` (`+1`) | Memang subscribe `unreadAlertCount` |
| `HeaderMenu` | `2x` (`+1`) | **`1x`** (diam) | Hanya subscribe `userName`, `isAuthenticated`, `actions` |
| `SessionTimeout` (Action-only) | `2x` (`+1`) | **`1x`** (0 re-render) | Hanya subscribe `s.actions` yang referensinya statis |
| `LoginContainer` | `2x` (`+1`) | **`1x`** (diam) | Hanya subscribe `isAuthenticated`, `userType`, `actions` |
| `PlantRoleSummary` | `2x` (`+1`) | **`1x`** (diam) | Menggunakan `useShallow` pada `{ activePlant, userType }` |
| `EDeliveryNote` (Control group) | **`1x`** | **`1x`** | Sudah memakai atomic selector `s => s.userType` |
| **Total Renders (6 komponen)** | **`11x`** | **`7x`** | `-36.4%` (`11 → 7`) saat update state non-terkait |
| Chrome DevTools `INP` (`localhost:3000`) | `43 ms` (`CLS: 0`) | **`37 ms`** (`CLS: 0`) | Turun `6 ms` (`-14.0%`) saat interaksi |
| Chrome DevTools `Scripting` (`localhost:3000`) | `37 ms` | **`26 ms`** | Turun `11 ms` (`-29.7%`) |

---

## 4. Solusi Teknis (Variabel Terisolasi)

- **Broken Mode:**
  - Memanggil `useAppStore()` tanpa selector di `SessionTimeout` dan `HeaderMenu` untuk mengambil `actions`.
  - Menggunakan inline object selector `s => ({ activePlant: s.activePlant, userType: s.userType })` tanpa `useShallow` di `PlantRoleSummary`.
- **Optimized Mode:**
  - Komponen action-only (`SessionTimeout`, `HeaderMenu`) hanya men-subscribe `s => s.actions` yang referensinya statis.
  - Multi-field selector di `PlantRoleSummary` dibungkus `useShallow(...)`.
  - Komponen single-field (`EDeliveryNote`, `LoginContainer`) menggunakan atomic selector (`s => s.userType`, `s => s.isAuthenticated`).

*(Detail potongan kode & analisis teknis lengkap ada di `agents/reports/exp-07-zustand-selector-analysis.md`.)*

---

## 5. Konteks Auth & Perbedaan Simulasi Lab vs `mkm-web`

- **Di simulasi Lab 7 (`store.ts`):** Tombol *Log Out* (`HeaderMenu`) dan *Expire Session* (`SessionTimeout`) sama-sama hanya memanggil `actions.logOut()` (`isAuthenticated: false`), sedangkan *Log In* / *Re-Authenticate* memanggil `actions.logIn()` (`isAuthenticated: true`). Keduanya hanya dipakai sebagai pemicu untuk menguji isolasi selector.
- **Di aplikasi aktual `mkm-web`:**
  - **Logout manual (`HeaderMenu`) & Idle timeout (`SessionTimeout`):** Langsung memanggil `useStore.logOut()` → reset state ke `initialState` (`token: null`, `refreshToken: null`, `id: 0`, `permissions: null`, `userType: "user"`) + redirect ke `callbackUrl` atau `/login`.
  - **Expire token (`401` di `interceptor.ts`):** Tidak langsung logout; interceptor mencoba `POST /Token/Refresh/${state.refreshToken}` terlebih dahulu. Jika berhasil, `setToken(...)` memperbarui `token`, `refreshToken`, `actor`, `permissions`, `userType`, dan `id` secara *silent* di background lalu me-retry request; jika gagal, baru memanggil `logOut()`.
  - **Relevansi dengan Lab 7:** Saat *silent refresh* (`setToken`) atau update state global lain terjadi di background, selector granular (`s.actions`, atomic selector, dan `useShallow`) memastikan komponen yang tidak bergantung pada `token` tidak ikut re-render.

---

## 6. Trade-off & Decision Matrix
- **Gunakan jika:** Store global memiliki kombinasi state yang jarang berubah (`authSlice`) dan state dinamis (`activePlant`, `sidebarCollapsed`, `selectedPeriod`, notification count), atau komponen hanya membutuhkan action (`logOut`, `setToken`).
- **Hindari / Perhatikan jika:** `actions` dibuat inline di dalam selector atau di-spread ulang saat `set(...)`; pastikan objek `actions` didefinisikan sekali saat inisialisasi `create(...)` dan tidak pernah ditimpa oleh `set(...)`, atau gunakan `useAppStore.getState().actions` langsung untuk event handler statis.
