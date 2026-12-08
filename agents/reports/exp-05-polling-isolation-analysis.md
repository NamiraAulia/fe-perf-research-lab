# Engineering Analysis Report: Lab 5 — Polling Isolation (`HeaderMenu` `useInfiniteQuery`)

**Target Audit:** MKM `HeaderMenu` (baris 69: `useInfiniteQuery` notifikasi dengan `refetchInterval: 3000`)  
**Lab Reference:** `/exp/05-polling-isolation` (`src/experiments/05-polling-isolation/PollingIsolationLab.tsx`)

---

## 1. Akar Masalah di MKM Codebase

Pada investigasi pola `HeaderMenu` MKM:
1. Hook `useInfiniteQuery` dengan `refetchInterval: 3000` dan state `popoverOpen` dipanggil langsung di level root `HeaderMenu`.
2. `HeaderMenu` juga merender pohon navigasi global (`NavMenu`), search input, dan profil user.
3. Ketika user membuka/menggulir list notifikasi hingga beberapa halaman (`page 1..N`), React Query menyimpan `N` halaman tersebut di dalam `InfiniteData`. Setiap 3 detik, `refetchInterval: 3000` memicu `useInfiniteQuery` melakukan sequential refetch untuk **seluruh halaman yang ter-cache**, dan setiap transisi `isFetching` / `data` memaksa root `HeaderMenu` beserta seluruh subtree navigasi ikut re-render.

### Mekanisme Teknis: Kenapa Broken vs Kenapa Optimized

- **Kenapa Broken menjadi Broken:**
  1. **Re-render Cascade dari Root:** Karena `useInfiniteQuery` berada di root `BrokenHeaderMenu`, setiap perubahan `isFetching` (`false -> true -> false`) atau `data` setiap 3 detik membuat React me-render ulang `BrokenHeaderMenu` beserta seluruh sibling di dalamnya (`HeaderNavList` 12 item + `HeaderSearchAndProfile`), meskipun komponen-komponen tersebut tidak membaca data notifikasi. *(Even dengan mitigasi MKM `!openPopover` + `slice(0, 1)` saat close, re-render root tiap 3 detik dan saat popover dibuka/tutup tetap terjadi).*
  2. **Over-fetching Payload & Multi-Page Refetch:** Polling memakai endpoint list notifikasi lengkap (`fetchNotificationsPage`, `pageSize=10`). Jika cache berisi 3 halaman (tanpa `slice(0, 1)`), 1 siklus poll memicu 3x request penuh secara beruntun.
- **Kenapa Optimized menjadi Optimized:**
  1. **Leaf Component Isolation + `React.memo`:** Polling dan state `popoverOpen` diisolasi ke `OptimizedNotificationBell`. `MemoHeaderNavList`, `MemoHeaderSearchAndProfile`, dan `MemoOptimizedHeaderMenu` dibungkus `React.memo` tanpa hook polling, sehingga `HeaderMenu Root` dan seluruh menu navigasi tetap **`1x` render**.
  2. **Lightweight Count Polling + Lazy Infinite List:** `Total API Requests` saat idle tetap berjalan tiap 3 detik (`MKM_POLL_INTERVAL_MS = 3000`), tetapi hanya memanggil `fetchUnreadCount` (`Lightweight Count Requests`). `useInfiniteQuery` di `OptimizedNotificationPopoverContent` memakai `enabled: open` (`destroyTooltipOnHide` pada `<Popover>`), sehingga `0` infinite page request terjadi selama popover tertutup.

### Contoh Case dari Kode (`PollingIsolationLab.tsx`)

- **Broken Case (`BrokenHeaderMenu`, baris 230–241 & 346–347):**
  ```tsx
  const notifQuery = useInfiniteQuery(
    ["mkm-notifications-broken"],
    ({ pageParam = 1 }) => fetchNotificationsPage(pageParam),
    {
      getNextPageParam: (lastPage) => lastPage.nextPage ?? undefined,
      refetchInterval: useMkmMitigation
        ? popoverOpen ? false : MKM_POLL_INTERVAL_MS
        : MKM_POLL_INTERVAL_MS,
    },
  );
  // Dirender sejajar di root yang sama:
  // <HeaderNavList activeKey={activeNav} onSelect={onSelectNav} />
  // <HeaderSearchAndProfile />
  ```
  Karena `notifQuery` dan `popoverOpen` berada di root `BrokenHeaderMenu`, setiap transisi polling membuat `HeaderNavList` dan `HeaderSearchAndProfile` ikut re-render, sekaligus men-trigger `fetchNotificationsPage` setiap 3 detik.

- **Optimized Case (`OptimizedNotificationPopoverContent`, `OptimizedNotificationBell`, `OptimizedHeaderMenu`, baris 364–469):**
  ```tsx
  // 1) Lazy list: hanya fetch halaman penuh saat popover dibuka (enabled: open)
  const listQuery = useInfiniteQuery(
    ["mkm-notifications-opt-list"],
    ({ pageParam = 1 }) => fetchNotificationsPage(pageParam),
    { enabled: open, getNextPageParam: (lastPage) => lastPage.nextPage ?? undefined, staleTime: 10_000 },
  );

  // 2) Leaf polling: hanya fetch count ringan di <OptimizedNotificationBell />
  const countQuery = useQuery(["mkm-notifications-opt-count"], fetchUnreadCount, {
    refetchInterval: MKM_POLL_INTERVAL_MS,
  });

  // 3) Root shell bebas hook polling & sibling dibungkus React.memo
  <OptimizedNotificationBell onPagesLoadedChange={onPagesLoadedChange} />
  <MemoHeaderNavList activeKey={activeNav} onSelect={onSelectNav} />
  <MemoHeaderSearchAndProfile />
  ```

---

## 2. Validasi Empiris di `fe-perf-research-lab`

Pengujian dilakukan pada production build (`npm run start`, route `/exp/05-polling-isolation`, `15.9 kB` page / `223 kB` First Load JS):

- **Broken Mode (`BrokenHeaderMenu`)**:
  - Dengan 3 halaman notifikasi ter-cache (`3 Pages Cached`), `25` API requests semuanya berupa `Infinite Page Requests`.
  - `HeaderMenu Root` dan `NavMenu Items` masing-masing re-render **`45x`**.
  - Chrome DevTools Performance mencatat `Scripting: 106 ms`, `Rendering: 58 ms`, `Painting: 32 ms`, dan `INP: 45 ms`.
- **Optimized Mode (`MemoOptimizedHeaderMenu` + `OptimizedNotificationBell`)**:
  - `HeaderMenu Root` dan `NavMenu Items` tetap **`1x`** (**-97.8%** re-render).
  - Hanya `NotificationBell Leaf` yang re-render (`14x`) untuk `9` `Lightweight Count Requests` (`0` infinite page requests).
  - Chrome DevTools Performance turun drastis: `Scripting: 22 ms` (**-79.2%**), `Rendering: 14 ms` (**-75.9%**), `Painting: 7 ms` (**-78.1%**), dan `INP: 33 ms` (**-26.7%**).

---

## 3. Rekomendasi Remediasi untuk MKM Production

1. **Ekstrak `NotificationBell` menjadi Leaf Component tersendiri**
   - Pindahkan seluruh state `popoverOpen`, `Badge`, dan hook polling dari `HeaderMenu` ke komponen `<NotificationBell />` yang terisolasi.
   - Bungkus komponen sibling statis (`NavMenu`, `HeaderSearch`, `UserProfile`) atau `HeaderMenu` shell dengan `React.memo` jika parent layout masih memiliki state/store yang sering berubah.
2. **Ganti Polling `useInfiniteQuery` dengan Lightweight Count Query**
   - Gunakan `useQuery(['notifications-unread-count'], fetchUnreadCount, { refetchInterval: 3000 })` di dalam `<NotificationBell />` untuk memperbarui angka badge tanpa mengunduh ulang array item notifikasi.
3. **Lazy-Mount `useInfiniteQuery` di dalam Popover/Drawer**
   - Pindahkan `useInfiniteQuery` ke komponen konten popover (`<NotificationPopoverContent />`) yang hanya di-mount saat `popoverOpen === true` (atau gunakan `enabled: popoverOpen`), sehingga polling latar belakang tidak pernah memicu refetch multi-page.
