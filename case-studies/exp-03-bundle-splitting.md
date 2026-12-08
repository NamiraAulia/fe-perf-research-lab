# Case Study: Heavy Bundle & Code Splitting (`next/dynamic`)

- **Slug / Route:** `/exp/03-bundle-splitting` (`/broken` vs `/optimized`)
- **Tanggal:** 2026-12-02
- **Stack Terkait:** Next.js 14.2.35 (Pages Router), `next/dynamic`, Ant Design 5 (`antd`), `@ant-design/icons`

## 1. Ringkasan 10 Detik
- **Masalah:** Meng-import modul UI berat (`antd` Drawer, Modal, Tabs, DatePicker, Table, Timeline, Statistic, Icons) secara statis di entry halaman memaksa browser mengunduh & mengeksekusi seluruh bundle tersebut pada *initial load* meskipun panel detail/export belum dibuka.
- **Solusi:** Memecah komponen berat menggunakan `next/dynamic(..., { ssr: false })` **dan** membungkusnya dengan conditional mount (`{isOpen && <HeavyComponent />}`) + `prefetch={false}` pada `<Link>` non-kritis.
- **Dampak Utama:** **First Load JS** turun dari **`389 kB` menjadi `88.9 kB` (-77.1%)**; **JS Transferred** di Network turun dari **`400 kB` menjadi `89.5 kB` (-77.6%)**; **`Scripting`** di Performance trace turun dari **`31 ms` menjadi `14 ms` (-54.8%)**.

## 2. Akar Masalah (Root Cause)
1. **Static Eager Import (`broken.tsx`):** Webpack/Next.js menggabungkan seluruh dependensi `HeavyDetailDrawer` dan `HeavyExportModal` (termasuk `antd` Drawer, Modal, Tabs, DatePicker, Table, Timeline, Statistic, Progress, & `@ant-design/icons`) ke dalam chunk halaman `/exp/03-bundle-splitting/broken`.
2. **Dynamic Wrapper Tanpa Conditional Mount:** Jika komponen `next/dynamic` tetap di-render secara tidak kondisional (mis. `<HeavyExportModal open={false} />`), Next.js tetap me-mount wrapper *dynamic* tersebut setelah initial hydration dan langsung memicu download chunk JS-nya di Network sebelum user mengklik apa pun.
3. **`<Link>` Default Prefetch (`prefetch={true}`):** Pada pengujian awal, tombol `<Link href=".../broken">` di header `PoStampingShell.tsx` mem-prefetch bundle `302 kB` milik `/broken` di background saat `/optimized` dimuat, sehingga total Network sempat tampak identik (`400 kB`) sampai ditambahkan `prefetch={false}`.

## 3. Bukti Empiris (`next build` & `next start` di Incognito)

| Metrik | Broken Mode | Optimized Mode | Delta |
|---|---:|---:|---:|
| **Route Size (`next build`)** | `302 kB` | `2.22 kB` | **-99.3% (-299.8 kB)** |
| **First Load JS (`next build`)** | `389 kB` | `88.9 kB` | **-77.1% (-300.1 kB)** |
| **Network JS Requests (`next start`)** | `14` requests | `9` requests | **-5 requests** |
| **Network JS Transferred (gzip)** | `400 kB` | `89.5 kB` | **-77.6% (-310.5 kB)** |
| **Network JS Resources (uncompressed)** | `1,302 kB` | `273 kB` | **-79.0% (-1,029 kB)** |
| **Performance `localhost` Transfer Size** | `798 kB` | `194 kB` | **-75.7% (-604 kB)** |
| **Performance `Scripting`** | `31 ms` | `14 ms` | **-54.8%** |
| **Performance Main Thread Time (`localhost`)** | `32.0 ms` | `13.8 ms` | **-56.9%** |
| **CLS** | `0` | `0` | `0` |

## 4. Perbandingan Kode (Broken vs Optimized)

### Broken (`src/pages/exp/03-bundle-splitting/broken.tsx`)
```tsx
import { HeavyDetailDrawer } from "@/experiments/03-bundle-splitting/HeavyDetailDrawer";
import { HeavyExportModal } from "@/experiments/03-bundle-splitting/HeavyExportModal";

// Seluruh antd Modal/Drawer/DatePicker/Table/Icons ikut terbundel di First Load JS
<HeavyExportModal open={isExportOpen} rows={exportRows} onClose={() => setIsExportOpen(false)} />
```

### Optimized (`src/pages/exp/03-bundle-splitting/optimized.tsx`)
```tsx
import dynamic from "next/dynamic";

const HeavyDetailDrawer = dynamic(
  () => import("@/experiments/03-bundle-splitting/HeavyDetailDrawer").then((m) => m.HeavyDetailDrawer),
  { ssr: false, loading: () => <div>Loading PO Detail Drawer chunk...</div> }
);

// Wajib dibungkus conditional mount agar chunk tidak diunduh sebelum tombol diklik
{isDetailOpen && selectedPo && (
  <HeavyDetailDrawer open={isDetailOpen} po={selectedPo} onClose={() => setIsDetailOpen(false)} />
)}
```

## 5. Trade-off & Decision Matrix
- **Gunakan jika:** Komponen memakai library berat (`antd` Modal/Drawer/DatePicker/Chart/Editor/PDF Export) dan **tidak langsung terlihat di viewport awal** (berada di balik klik tombol, tab sekunder, atau role tertentu).
- **Hindari jika:** Komponen berada *above-the-fold* dan wajib langsung tampil saat *first paint* (lazy load justru menunda LCP dan memunculkan loading flash), atau komponennya terlalu kecil (< 10 kB) sehingga overhead HTTP chunk baru tidak sebanding.
