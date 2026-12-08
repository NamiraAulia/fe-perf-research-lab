# Lab 3 Analysis Report: Heavy Bundle & Code Splitting (`next/dynamic`)

- **Tanggal:** 2026-12-02
- **Target Eksperimen:** `/exp/03-bundle-splitting/broken` vs `/exp/03-bundle-splitting/optimized`
- **Lingkungan Uji:** Next.js `14.2.35` (`npm run build` & `npm run start`), Chrome Incognito (tanpa ekstensi), `Disable cache` aktif pada audit Network.

---

## 1. Latar Belakang (Korelasi dengan MKM `purchase-order-stamping`)
Pada audit Chrome DevTools Performance halaman list MKM (`localhost:3000/order/purchase-order-stamping`) sebelumnya, ditemukan bahwa:
- `Rendering` tabel utama relatif kecil (`42–49 ms`) karena `pageSize = 10`.
- Bottleneck utama justru berada pada **initial JS `Scripting: 1,370–1,509 ms`** disertai **Long Tasks merah** sebelum `DCL` / `LCP` (`1.73s–2.22s`).

Lab 3 mengisolasi 1 variabel teknis untuk membuktikan dampak pemecahan modul berat yang tidak dibutuhkan saat *first paint* (Detail PO Drawer & Export Modal berbasis `antd` + `@ant-design/icons`) dari **static import** menjadi **`next/dynamic` + conditional mount**.

---

## 2. Hasil Audit Build (`npm run build`)

```text
Route (pages)                                 Size     First Load JS
├ ○ /exp/03-bundle-splitting                  1.49 kB          85 kB
├ ○ /exp/03-bundle-splitting/broken           302 kB          389 kB
└ ○ /exp/03-bundle-splitting/optimized        2.22 kB        88.9 kB
+ First Load JS shared by all                 85.2 kB
```

- **Penghematan Route Size:** `302 kB` &rarr; `2.22 kB` (**-99.3%**)
- **Penghematan First Load JS:** `389 kB` &rarr; `88.9 kB` (**-77.1% / -300.1 kB**)

---

## 3. Hasil Audit Runtime (`npm run start` — Chrome Incognito)

### A. Tab Network (`JS` Filter + `Disable cache`)
| Metrik | Broken Mode | Optimized Mode | Delta |
| --- | ---: | ---: | ---: |
| **JS Requests** | `14` | `9` | `-5` |
| **JS Transferred (gzip)** | `400 kB` | `89.5 kB` | **-77.6% (-310.5 kB)** |
| **JS Resources (uncompressed)** | `1,302 kB` | `273 kB` | **-79.0% (-1,029 kB)** |
| **Finish / DOMContentLoaded / Load** | `163 ms` / `116 ms` / `116 ms` | `54 ms` / `71 ms` / `72 ms` | **~2.3x–3x lebih cepat** |

### B. Tab Performance (`Record and reload page ↻`)
| Metrik | Broken Mode | Optimized Mode | Delta |
| --- | ---: | ---: | ---: |
| **`localhost` Transfer Size** | `798 kB` | `194 kB` | **-75.7% (-604 kB)** |
| **Scripting** | `31 ms` | `14 ms` | **-54.8%** |
| **Main Thread Time (`localhost`)** | `32.0 ms` | `13.8 ms` | **-56.9%** |
| **LCP / CLS** | `0.07 s` / `0` | `0.12 s` / `0` | *Good (< 2.5s)* / `0` |

> **Catatan Lapangan Penting (Temuan Selama Pengujian):**
> 1. **Efek Ekstensi & `next dev`:** Pengujian awal di browser biasa sempat menampilkan `~4.9 MB` karena ekstensi Chrome (*Immersive Translate*) dan tab `next dev` sebelumnya; audit di Incognito dengan `npm run start` langsung menghasilkan angka bersih sesuai build.
> 2. **Efek `<Link prefetch={true}>` (Default Next.js):** Sebelum ditambahkan `prefetch={false}` pada tombol navigasi `PoStampingShell.tsx`, halaman `/optimized` tetap mencatat `400 kB` di Network karena `<Link href=".../broken">` langsung mem-prefetch chunk `302 kB` milik `/broken` setelah hydration. Setelah `prefetch={false}` diterapkan, transfer JS `/optimized` turun ke **`89.5 kB`**.

---

## 4. Contoh Implementasi Broken vs Optimized

### Broken (`static import` + unconditional mount)
```tsx
import { HeavyDetailDrawer } from "@/experiments/03-bundle-splitting/HeavyDetailDrawer";
import { HeavyExportModal } from "@/experiments/03-bundle-splitting/HeavyExportModal";

export default function Page() {
  const [isExportOpen, setIsExportOpen] = useState(false);
  return (
    <>
      <HeavyExportModal
        open={isExportOpen}
        rows={exportRows}
        onClose={() => setIsExportOpen(false)}
      />
    </>
  );
}
```

### Optimized (`next/dynamic` + conditional mount `{isOpen && ...}`)
```tsx
import dynamic from "next/dynamic";

const HeavyDetailDrawer = dynamic(
  () =>
    import("@/experiments/03-bundle-splitting/HeavyDetailDrawer").then(
      (mod) => mod.HeavyDetailDrawer
    ),
  { ssr: false }
);

const HeavyExportModal = dynamic(
  () =>
    import("@/experiments/03-bundle-splitting/HeavyExportModal").then(
      (mod) => mod.HeavyExportModal
    ),
  { ssr: false }
);

export default function Page() {
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);
  return (
    <>
      {isDetailOpen && selectedPo && (
        <HeavyDetailDrawer
          open={isDetailOpen}
          po={selectedPo}
          onClose={() => setIsDetailOpen(false)}
        />
      )}
      {isExportOpen && (
        <HeavyExportModal
          open={isExportOpen}
          rows={exportRows}
          onClose={() => setIsExportOpen(false)}
        />
      )}
    </>
  );
}
```

---

## 5. Rekomendasi untuk MKM (`purchase-order-stamping`)
Untuk menurunkan **`Scripting: 1,370–1,509 ms`** di halaman list MKM:
1. Audit seluruh modal, drawer, dan helper export (mis. `PODetailsContainer`, modal `Delivery Plan Change`, generator PDF/Excel) yang di-import statis di halaman list.
2. Pindahkan ke `next/dynamic(..., { ssr: false })` dan pastikan di-render dengan pola `{isOpen && <ModalComponent />}` agar tidak otomatis terunduh saat initial hydration.
3. Nonaktifkan `prefetch={false}` pada `<Link>` menuju halaman detail/sub-halaman berat yang jarang langsung diklik semua user.
