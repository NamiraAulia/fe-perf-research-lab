# Case Study: Lab 5 — Polling Isolation (`HeaderMenu` `useInfiniteQuery` `refetchInterval: 3000`)

**Route:** `/exp/05-polling-isolation`  
**Stack:** Next.js `14.2.35` (Pages Router), React `18`, `@tanstack/react-query` `^4.44.0`, `antd` `^5.29.3`  
**Domain:** Global Navigation Shell (`HeaderMenu` dengan 12 item navigasi, Search, Profile) + Polling Notifikasi PO & Delivery (`MKM_POLL_INTERVAL_MS = 3000`)

---

## 1. Masalah (Bottleneck / Anti-Pattern)

Pada pola layout global seperti `HeaderMenu` MKM (baris 69), `useInfiniteQuery` dengan `refetchInterval: 3000` dipanggil langsung di **root komponen `HeaderMenu`**:
- Setiap 3 detik, seluruh komponen sibling di dalam `HeaderMenu` (`NavMenu Items`, `Header Search & Profile`, dan root shell) ikut re-render setiap kali `isFetching` atau `data` polling berubah, padahal komponen navigasi tersebut sama sekali tidak membaca data notifikasi.
- Lebih parah lagi, karena menggunakan `useInfiniteQuery` di root untuk polling badge/notifikasi, ketika user sudah pernah memuat beberapa halaman (`Load Pages 1–3`), setiap 1 siklus polling akan **me-refetch seluruh halaman yang ada di cache secara beruntun** (`N` page requests per 3 detik), bukan hanya mengecek `unreadCount`.

---

## 2. Solusi Teknis (Variabel Terisolasi)

Zero business logic mutation: mock API (`fetchNotificationsPage`, `fetchUnreadCount`), struktur data notifikasi (`PoNotification`, `NotificationPage`), dan interval polling (`3000 ms`) identik pada kedua mode.

1. **Broken Mode (`BrokenHeaderMenu`)**:
   - `useInfiniteQuery(["mkm-notifications-broken"], ..., { refetchInterval: 3000 })` dipasang langsung di `BrokenHeaderMenu` (root).
   - Sibling (`HeaderNavList`, `HeaderSearchAndProfile`) dan `BrokenHeaderMenu` ikut terpicu re-render di setiap siklus polling, dan setiap siklus me-refetch seluruh page yang sudah di-cache (`3 page`).
2. **Optimized Mode (`MemoOptimizedHeaderMenu` + `OptimizedNotificationBell`)**:
   - `OptimizedHeaderMenu` dibungkus `React.memo` (`MemoOptimizedHeaderMenu`) dan **bebas dari hook polling**.
   - Polling dipindahkan ke leaf component `OptimizedNotificationBell` menggunakan query ringan `useQuery(["mkm-notifications-opt-count"], fetchUnreadCount, { refetchInterval: 3000 })` (hanya `1` request ringan per siklus).
   - `useInfiniteQuery` (`OptimizedNotificationPopoverContent`) hanya aktif secara *lazy* saat `Popover` notifikasi dibuka (`enabled: open`, dengan `destroyTooltipOnHide`).

### Kenapa Broken Bisa Jadi Broken & Kenapa Optimized Bisa Jadi Optimized?

| Aspek | Kenapa Broken Menjadi Broken | Kenapa Optimized Menjadi Optimized |
| :--- | :--- | :--- |
| **Lokasi Hook & State** | `useInfiniteQuery` + state `popoverOpen` menempel di root `BrokenHeaderMenu`. Setiap transisi `isFetching` (`false → true → false`) dan update `data` menandai root component dirty, memicu **re-render cascade** ke seluruh `NavMenu Items` (12 item) & `Header Search & Profile`. | Hook polling & `popoverOpen` dipindah ke komponen daun (`OptimizedNotificationBell`). `MemoHeaderNavList` dan `MemoHeaderSearchAndProfile` dibungkus `React.memo`, sehingga perubahan state polling **terisolasi di leaf** dan tidak pernah menyentuh root `HeaderMenu`. |
| **Jenis & Beban Polling API** | Target `refetchInterval: 3000` adalah `useInfiniteQuery` (`fetchNotificationsPage`). Setiap 3 detik aplikasi mengunduh payload list lengkap, dan jika user pernah scroll `1–3` page (tanpa mitigasi `slice(0, 1)`), 1 siklus poll memicu **3 HTTP request sekaligus**. | Target `refetchInterval: 3000` diganti ke `useQuery` ringan (`fetchUnreadCount`). Selama popover tertutup, `Infinite Page Requests` = **`0`**. List lengkap (`useInfiniteQuery`) baru di-fetch saat popover dibuka (`enabled: open`). |
| **Frekuensi vs Dampak** | Frekuensi tetap 1 siklus per 3 detik, namun tiap siklus menghasilkan **payload berat (atau N× request)** + **full subtree re-render** (tetap terjadi meski memakai mitigasi MKM `!openPopover` + `slice(0, 1)`). | Frekuensi `Total API Requests` saat idle tetap 1x per 3 detik (karena interval polling sama-sama `3000 ms`), tetapi tiap hit hanya berupa **count request ringan** dan hanya me-render ulang **1 leaf component** (`NotificationBell`). |

### Contoh Case dari Kode (`PollingIsolationLab.tsx`)

1. **Case Broken (`BrokenHeaderMenu`, baris 226–267 & 346–347):**
   `useInfiniteQuery` dan `popoverOpen` berada di root `BrokenHeaderMenu`, langsung satu level dengan `HeaderNavList` dan `HeaderSearchAndProfile`:
   ```tsx
   function BrokenHeaderMenu({ activeNav, onSelectNav, onPagesLoadedChange }) {
     const [popoverOpen, setPopoverOpen] = useState(false);
     const [useMkmMitigation, setUseMkmMitigation] = useState(false);

     // Polling menempel di root HeaderMenu -> tiap 3 detik memicu re-render seluruh subtree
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

     return (
       <div>
         {/* ...Badge & Popover... */}
         <HeaderNavList activeKey={activeNav} onSelect={onSelectNav} />
         <HeaderSearchAndProfile />
       </div>
     );
   }
   ```
   - **Dampak:** Setiap `notifQuery.isFetching` atau `notifQuery.data` berubah, `BrokenHeaderMenu` re-render → `HeaderNavList` (12 item menu) & `HeaderSearchAndProfile` ikut re-render, dan tiap siklus me-refetch `fetchNotificationsPage` (3× request jika 3 page ter-cache tanpa `slice(0, 1)`).

2. **Case Optimized (`OptimizedNotificationBell` + `MemoOptimizedHeaderMenu`, baris 357–469):**
   Polling count dipindah ke leaf `OptimizedNotificationBell`, `useInfiniteQuery` di-gate dengan `enabled: open`, dan `HeaderMenu` + sibling-nya di-memoize:
   ```tsx
   function OptimizedNotificationPopoverContent({ open, onPagesLoadedChange }) {
     const listQuery = useInfiniteQuery(
       ["mkm-notifications-opt-list"],
       ({ pageParam = 1 }) => fetchNotificationsPage(pageParam),
       {
         enabled: open, // Lazy: 0 Infinite Page Requests selama popover tertutup
         getNextPageParam: (lastPage) => lastPage.nextPage ?? undefined,
         staleTime: 10_000,
       },
     );
     // ...
   }

   function OptimizedNotificationBell({ onPagesLoadedChange }) {
     const [popoverOpen, setPopoverOpen] = useState(false);
     const countQuery = useQuery(
       ["mkm-notifications-opt-count"],
       fetchUnreadCount,
       { refetchInterval: MKM_POLL_INTERVAL_MS }, // Hanya poll count ringan tiap 3 detik
     );

     return (
       <Popover
         open={popoverOpen}
         onOpenChange={setPopoverOpen}
         destroyTooltipOnHide
         content={<OptimizedNotificationPopoverContent open={popoverOpen} onPagesLoadedChange={onPagesLoadedChange} />}
       >
         <Badge count={countQuery.data?.unreadCount ?? 0} size="small">
           <Button size="small">Notifikasi</Button>
         </Badge>
       </Popover>
     );
   }

   function OptimizedHeaderMenu({ activeNav, onSelectNav, onPagesLoadedChange }) {
     return (
       <div>
         <OptimizedNotificationBell onPagesLoadedChange={onPagesLoadedChange} />
         <MemoHeaderNavList activeKey={activeNav} onSelect={onSelectNav} />
         <MemoHeaderSearchAndProfile />
       </div>
     );
   }
   ```
   - **Dampak:** Saat `countQuery` polling tiap 3 detik, hanya `OptimizedNotificationBell` yang re-render; `MemoOptimizedHeaderMenu`, `MemoHeaderNavList`, dan `MemoHeaderSearchAndProfile` tetap `1x`.

---

## 3. Hasil Pengukuran Empiris (Production Build `npm run start`, Chrome Performance)

Build output (`/exp/05-polling-isolation`): Page Size `15.9 kB`, First Load JS `223 kB`.  
Skenario uji: **Broken Mode** (Load Pages 1–3 + polling cycles) vs **Optimized Mode** (`Reset Metrics & Counters` + `Simulate 5x Poll Cycles`).

| Metrik | Broken Mode (`useInfiniteQuery` di Root) | Optimized Mode (Leaf Isolation + Count Query) | Perubahan |
| :--- | :---: | :---: | :---: |
| **`HeaderMenu Root` Render Count** | `45x` | `1x` | **-97.8%** |
| **`NavMenu Items` (12 items) Render Count** | `45x` | `1x` | **-97.8%** |
| **`NotificationBell Leaf` Render Count** | *(menyatu di Root)* | `14x` | **Terisolasi di leaf** |
| **Total API Requests** | `25` | `9` | **-64.0%** |
| **Infinite Page Requests** | `25` *(3 page/poll)* | `0` | **-100.0%** |
| **Lightweight Count Requests** | `0` | `9` *(1 req/poll)* | **Payload ringan** |
| **INP (Interaction to Next Paint)** | `45 ms` | `33 ms` | **-26.7%** |
| **CLS** | `0.00` | `0.00` | `0` |
| **DevTools Scripting** | `106 ms` *(range 9.10 s)* | `22 ms` *(range 1.86 s)* | **-79.2%** |
| **DevTools Rendering** | `58 ms` | `14 ms` | **-75.9%** |
| **DevTools Painting** | `32 ms` | `7 ms` | **-78.1%** |

---

## 4. Kesimpulan & Aturan Keputusan

- **Kapan wajib memisahkan polling ke leaf component?** Selalu, jika hook polling (`refetchInterval`) berada di layout/shell global (`HeaderMenu`, `Sidebar`, `AppLayout`) yang membungkus navigasi, search bar, dan profil user.
- **Pisahkan `unreadCount` dari `useInfiniteQuery`**: Jangan gunakan `useInfiniteQuery` sebagai target `refetchInterval` hanya untuk menampilkan badge angka notifikasi. Gunakan endpoint/query `count` yang ringan di leaf component, dan aktifkan `useInfiniteQuery` secara lazy hanya saat popover/drawer notifikasi dibuka.
