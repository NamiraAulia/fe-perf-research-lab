# Case Study: Lab 6 — Jotai Atom Granularity vs Lifting State (`SubmitDelivery` / `PO` Pattern)

**Route:** `/exp/06-jotai-granularity`  
**Stack:** Next.js `14.2.35` (Pages Router), React `18`, `jotai` `^3.0.2`, `antd` `^5.29.3`  
**Domain:** Delivery Order & Purchase Order Table (`200` baris deterministic fixture dengan `TabBar`, `FilterPanel`, `SummaryMetricsBar`, `SelectionActionBar`, dan checkbox selection)

---

## 1. Masalah (Bottleneck / Anti-Pattern)

Pada container besar di aplikasi produksi seperti `SubmitDeliveryContainer.tsx` dan `PlanDTS` / `POContainer.tsx` di `mkm-web`, state UI (`activeTab`, `searchQuery`, `statusFilter`, dan `checkedList: string[]`) sering diletakkan bersama di **top-level `useState` container** lalu di-pass sebagai props ke seluruh child:
- **Re-render Cascade:** Setiap kali user mencentang **1 checkbox baris**, `checkedList` di root container berubah -> `ContainerRoot`, `TabBar`, `FilterPanel`, `SummaryMetricsBar`, `SelectionActionBar`, dan **seluruh 200 baris tabel** ikut re-render, meskipun 199 baris lainnya dan panel filter/tab tidak mengalami perubahan data.
- **Lookup $O(n)$ & Callback Inline:** Pengecekan status centang memakai `checkedList.includes(row.id)` ($O(n)$ per baris) dan handler `onToggle={() => toggleRow(row.id)}` dibuat ulang setiap render.

---

## 2. Solusi Teknis (Variabel Terisolasi)

Zero business logic mutation: kedua mode memakai fixture `DELIVERY_ROWS` (`200` baris), fungsi filter `filterDeliveryRows`, kalkulasi `computeSummaryMetrics`, dan UI Ant Design/Tailwind yang identik.

1. **Broken Mode (`BrokenContainer`)**:
   - Menyimpan `activeTab`, `searchQuery`, `statusFilter`, dan `checkedList: string[]` di top-level `useState`.
   - Mengoper props dan inline callback ke `BrokenTabBar`, `BrokenFilterPanel`, `BrokenSummaryMetricsBar`, `BrokenSelectionActionBar`, dan `200` `<BrokenRow />` dengan `checkedList.includes(row.id)`.
2. **Optimized Mode (`OptimizedContainer` + Jotai `<Provider>`)**:
   - Memecah state menjadi atom independen di [`atoms.ts`](../src/experiments/06-jotai-granularity/atoms.ts): `activeTabAtom`, `searchQueryAtom`, `statusFilterAtom`, dan `checkedSetAtom` (`Set<string>` untuk lookup $O(1)$).
   - `filteredRowsAtom` dan `summaryMetricsAtom` menjadi derived atom yang hanya bergantung pada tab & filter (tidak bergantung pada `checkedSetAtom`).
   - Setiap `<MemoizedOptimizedRow />` (`React.memo`) membuat derived atom per baris yang stabil lewat `useMemo(() => atom((get) => get(checkedSetAtom).has(row.id)), [row.id])` dan mengupdate `checkedSetAtom` secara immutable (`new Set(prev)`).
   - `OptimizedContainer` tidak men-subscribe atom apa pun sehingga tetap statis saat state berubah.

---

## 3. Bukti Empiris (`next build` + Chrome DevTools Production Benchmark)

Hasil build produksi (`npm run build` pada Next.js `14.2.35`):

| Metrik | Hasil `next build` |
|---|---|
| Route Size (`/exp/06-jotai-granularity`) | `7.78 kB` |
| First Load JS | `230 kB` (`shared by all: 86 kB`) |
| TypeScript (`npx tsc --noEmit`) | `0` error |
| ESLint (`npm run lint`) | `0` warning / `0` error |

### Hasil Pengukuran Chrome DevTools Performance (Production + Incognito)

Diukur pada `http://localhost:3000/exp/06-jotai-granularity` menggunakan `npm run build && npm run start` di jendela **Chrome Incognito** (tanpa overhead browser extension dan tanpa double-render `React.StrictMode` dev):

| Metrik | Broken Mode (`Lifted useState`) | Optimized Mode (`Jotai`) | Delta |
| :--- | :---: | :---: | :--- |
| **INP** (Interaction to Next Paint) | `70 ms` | **`44 ms`** | **-37%** lebih responsif |
| **`localhost` Main Thread Time** *(1st party)* | `87.3 ms` | **`25.5 ms`** | **-71%** (~3.4x lebih ringan) |
| **Scripting** | `133 ms` | **`56 ms`** | **-58%** |
| **Rendering** | `91 ms` | **`55 ms`** | **-40%** |
| **Painting** | `121 ms` | **`78 ms`** | **-36%** |
| **CLS** | `0` | `0` | Stabil |

### Perbandingan `<RenderCounter />` di UI (Simulasi Filter `Pending` + Toggle 1 Checkbox)

| Komponen / Counter | Broken Mode | Optimized Mode (`Jotai`) | Keterangan |
| :--- | :---: | :---: | :--- |
| `ContainerRoot` | `8x` | **`1x`** | Root container tetap statis (0 re-render tambahan) |
| `TabBar` | `8x` | **`1x`** | Tidak ikut re-render saat filter/checkbox berubah |
| `FilterPanel` | `8x` | **`2x`** | Hanya re-render saat filter status diubah |
| `SummaryMetricsBar` | `8x` | **`2x`** | Hanya re-render saat `filteredRowsAtom` berubah |
| `SelectionActionBar` | `8x` | **`2x`** | Hanya re-render saat `checkedSetAtom` berubah |
| `Total Row Renders` | `1068x` | **`201x`** | `200` mount awal + **`1` baris** saat checkbox dicentang |

> **Catatan Pengukuran:** Pada mode `next dev` (non-incognito), hasil sempat menunjukkan noise `React.StrictMode` (`2x` render pada mount awal -> `400x`) dan `118 ms` overhead dari browser extension (`React Developer Tools` & `Immersive Translate`). Pengujian di production build + Incognito di atas mengisolasi overhead JS aplikasi secara murni (`localhost`: `87.3 ms` → `25.5 ms`).

---

## 4. Analisis Kode yang Mempengaruhi Performa (Broken vs Optimized)

### A. Sumber Bottleneck di `BrokenContainer` ([`JotaiGranularityLab.tsx`](../src/experiments/06-jotai-granularity/JotaiGranularityLab.tsx#L298-L403))

1. **Top-level `useState` menyatukan semua domain state di satu root:**
   ```tsx
   const [activeTab, setActiveTab] = useState<DeliveryTab>("all");
   const [searchQuery, setSearchQuery] = useState("");
   const [statusFilter, setStatusFilter] = useState<"ALL" | DeliveryStatus>("ALL");
   const [checkedList, setCheckedList] = useState<string[]>([]);

   const filteredRows = filterDeliveryRows(DELIVERY_ROWS, activeTab, searchQuery, statusFilter);
   const summaryMetrics = computeSummaryMetrics(filteredRows);
   ```
   Setiap kali `checkedList` berubah (misal centang 1 baris), seluruh fungsi `BrokenContainer` dieksekusi ulang—termasuk menghitung ulang `filterDeliveryRows` dan `computeSummaryMetrics` serta me-render ulang `TabBar`, `FilterPanel`, `SummaryMetricsBar`, dan `SelectionActionBar` (`8x` serempak).

2. **Lookup $O(n)$ + inline callback di loop tabel:**
   ```tsx
   {filteredRows.map((row) => (
     <BrokenRow
       key={row.id}
       row={row}
       isChecked={checkedList.includes(row.id)} // O(n) per baris
       onToggle={() => toggleRow(row.id)}       // referensi fungsi baru tiap render
     />
   ))}
   ```
   Karena `BrokenContainer` me-render ulang seluruh `<tbody>`, setiap baris melakukan `checkedList.includes(row.id)` dan menerima prop `onToggle` baru. Akibatnya `Total Row Renders` membengkak hingga `1068x`.

---

### B. Solusi Isolasi di `OptimizedContainer` & [`atoms.ts`](../src/experiments/06-jotai-granularity/atoms.ts#L12-L50)

1. **Memecah state menjadi atom independen + `Set<string>` ($O(1)$):**
   ```ts
   // atoms.ts
   export const activeTabAtom = atom<DeliveryTab>("all");
   export const searchQueryAtom = atom<string>("");
   export const statusFilterAtom = atom<"ALL" | DeliveryStatus>("ALL");

   // Set<string> memberi lookup O(1) per baris; update selalu membuat referensi Set baru.
   export const checkedSetAtom = atom<Set<string>>(new Set<string>());

   export const toggleRowCheckAtom = atom(null, (get, set, id: string) => {
     const next = new Set(get(checkedSetAtom));
     if (next.has(id)) next.delete(id);
     else next.add(id);
     set(checkedSetAtom, next);
   });
   ```
   `filteredRowsAtom` dan `summaryMetricsAtom` hanya membaca `activeTabAtom`, `searchQueryAtom`, dan `statusFilterAtom`—tidak bergantung pada `checkedSetAtom`. Saat checkbox dicentang, `FilterPanel`, `TabBar`, dan `SummaryMetricsBar` tidak menerima update sama sekali.

2. **Root Container tanpa subscription (`ContainerRoot: 1x`):**
   ```tsx
   function OptimizedContainer({ simTriggerRef }) {
     return (
       <Provider>
         <OptimizedSimulationBridge simTriggerRef={simTriggerRef} />
         {/* RenderCounter ContainerRoot tetap 1x karena komponen ini tidak memanggil useAtomValue */}
         ...
       </Provider>
     );
   }
   ```

3. **Derived Atom per baris yang stabil + `React.memo` (`Total Row Renders: 201x`):**
   ```tsx
   const MemoizedOptimizedRow = React.memo(function OptimizedRow({ row }: { row: DeliveryOrderRow }) {
     // Stabil per row.id: hanya re-render jika boolean has(row.id) milik baris ini berubah
     const isCheckedAtom = useMemo(
       () => atom((get) => get(checkedSetAtom).has(row.id)),
       [row.id],
     );
     const isChecked = useAtomValue(isCheckedAtom);
     const toggleRow = useSetAtom(toggleRowCheckAtom);

     return (
       <input
         type="checkbox"
         checked={isChecked}
         onChange={() => toggleRow(row.id)}
       />
     );
   });
   ```
   - `useMemo(..., [row.id])` memastikan referensi `isCheckedAtom` tidak dibuat ulang tiap render.
   - Saat 1 checkbox dicentang, `checkedSetAtom` berubah, tetapi untuk **199 baris lainnya** hasil evaluasi `get(checkedSetAtom).has(row.id)` tetap `false` (sama dengan nilai sebelumnya), sehingga Jotai **tidak memicu re-render** pada baris-baris tersebut. Hanya **1 baris** yang berubah (`200` mount awal + `1` = `201x`), memangkas `localhost` Main Thread Time dari `87.3 ms` menjadi `25.5 ms` (**-71%**).

---

## 5. Trade-off & Decision Matrix

- **Gunakan Jotai atomic state + derived per-row atom + `Set` jika:**
  - Container memiliki banyak panel independen (Tab, Filter, Summary, ActionBar, Table) yang sebelumnya terikat ke satu top-level `useState`.
  - Ada interaksi frekuensi tinggi per baris (seperti checkbox multi-select pada ratusan baris) yang tidak boleh memicu re-render baris lain atau panel ringkasan.
- **Hindari jika:**
  - Komponen kecil/terisolasi dengan 1–2 state lokal yang memang hanya dibaca oleh satu subtree kecil (cukup `useState` lokal tanpa overhead atom).
  - Derived atom per baris dibuat *inline* di render tanpa `useMemo` atau `atomFamily` (referensi atom baru setiap render akan membatalkan optimasi subscription).
