# Engineering Analysis Report: Lab 6 — Jotai Atom Granularity vs Lifting State (`SubmitDelivery` / `PO`)

**Target Audit:** MKM `SubmitDeliveryContainer` / `PlanDTS` / `POContainer` (top-level `useState` + prop drilling `checkedList: string[]` + `includes()` $O(n)$)  
**Lab Reference:** `/exp/06-jotai-granularity` (`src/experiments/06-jotai-granularity/JotaiGranularityLab.tsx`, `src/experiments/06-jotai-granularity/atoms.ts`)

---

## 1. Akar Masalah di MKM Codebase

Pada container halaman transaksi besar seperti `SubmitDeliveryContainer` dan `POContainer`:
1. State UI lintas-bagian (`activeTab`, `searchQuery`, `statusFilter`, dan `checkedList: string[]`) diletakkan bersama di **top-level `useState` container**.
2. Seluruh panel (`TabBar`, `FilterPanel`, `SummaryMetricsBar`, `SelectionActionBar`) dan seluruh baris tabel (`200` baris) menerima data serta callback langsung via props dari root container tanpa isolasi subscription.
3. Setiap kali user mencentang **1 checkbox baris** atau berpindah tab, root container mengalami re-render dan menyebarkan *re-render cascade* ke seluruh child tree, sementara tiap baris juga mengeksekusi pencarian linear `checkedList.includes(row.id)` ($O(n)$).

### Mekanisme Teknis: Kenapa Broken vs Kenapa Optimized

- **Kenapa Broken menjadi Broken:**
  1. **Re-render Cascade dari Root Container:** Karena `checkedList` dan `activeTab` berada di `BrokenContainer`, perubahan sekecil apa pun (misal centang 1 baris) me-render ulang `ContainerRoot`, `BrokenTabBar`, `BrokenFilterPanel`, `BrokenSummaryMetricsBar`, `BrokenSelectionActionBar`, dan **seluruh `200` `BrokenRow`**.
  2. **Lookup Linear $O(n)$ & Inline Handler:** Tiap `BrokenRow` menerima `isChecked={checkedList.includes(row.id)}` ($O(n)$ per baris) dan `onToggle={() => toggleRow(row.id)}` yang selalu membuat referensi fungsi baru di setiap render.
- **Kenapa Optimized menjadi Optimized:**
  1. **Atomic State + `Provider` Scope:** State dipecah ke atom independen (`activeTabAtom`, `searchQueryAtom`, `statusFilterAtom`, `checkedSetAtom`) di dalam `<Provider>` sehingga `OptimizedContainer` tidak men-subscribe atom apa pun (`ContainerRoot` tetap **`1x`**).
  2. **Derived Per-Row Atom + `Set<string>` $O(1)$ + `React.memo`:** Setiap `MemoizedOptimizedRow` membungkus derived atom per baris (`useMemo(() => atom((get) => get(checkedSetAtom).has(row.id)), [row.id])`). Saat 1 checkbox diubah, **hanya 1 baris terkait** yang menghasilkan nilai boolean baru dan re-render; 199 baris lainnya tetap diam.
  3. **Derived Selector Terpisah:** `filteredRowsAtom` dan `summaryMetricsAtom` hanya bergantung pada `activeTabAtom`, `searchQueryAtom`, dan `statusFilterAtom` — tidak ikut terpicu saat `checkedSetAtom` berubah. Sebaliknya, `selectedCountAtom` hanya bergantung pada `checkedSetAtom`, sehingga `SelectionActionBar` tidak re-render saat tab atau filter berubah.

### Contoh Case dari Kode (`JotaiGranularityLab.tsx` & `atoms.ts`)

- **Broken Case (`BrokenContainer`, `JotaiGranularityLab.tsx` baris 298–403):**
  ```tsx
  const [activeTab, setActiveTab] = useState<DeliveryTab>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | DeliveryStatus>("ALL");
  const [checkedList, setCheckedList] = useState<string[]>([]);

  {filteredRows.map((row) => (
    <BrokenRow
      key={row.id}
      row={row}
      isChecked={checkedList.includes(row.id)} // O(n) per row
      onToggle={() => toggleRow(row.id)}      // new function ref every render
    />
  ))}
  ```
  Setiap update state di `BrokenContainer` memaksa seluruh panel dan seluruh baris di `filteredRows` ikut re-render.

- **Optimized Case (`atoms.ts` baris 12–50 & `MemoizedOptimizedRow`, `JotaiGranularityLab.tsx` baris 546–558):**
  ```tsx
  // atoms.ts: O(1) lookup Set & derived selectors terpisah
  export const checkedSetAtom = atom<Set<string>>(new Set<string>());
  export const selectedCountAtom = atom<number>((get) => get(checkedSetAtom).size);
  export const summaryMetricsAtom = atom<DeliverySummaryMetrics>((get) =>
    computeSummaryMetrics(get(filteredRowsAtom)),
  );

  // JotaiGranularityLab.tsx: per-row derived boolean atom + React.memo
  const isCheckedAtom = useMemo(
    () => atom((get) => get(checkedSetAtom).has(row.id)),
    [row.id],
  );
  const isChecked = useAtomValue(isCheckedAtom);
  ```

---

## 2. Validasi Empiris di `fe-perf-research-lab`

### A. Observasi Interaktif (Dev Mode — `npm run dev` dengan `reactStrictMode: true`)

Pada pengujian berurutan (**Aksi 1:** Toggle 1 Checkbox → **Aksi 2:** Pindah Tab ke `Pending` yang berisi 67 baris), `next.config.mjs` mengaktifkan `reactStrictMode: true` sehingga setiap render di dev mode dieksekusi **2x** per *commit* (`+2x` pada panel, `+400` untuk 200 baris, `+134` untuk 67 baris):

| Komponen / Counter | Broken (Setelah Checkbox) | Broken (Setelah Pindah Tab `Pending`) | Optimized Jotai (Setelah Checkbox) | Optimized Jotai (Setelah Pindah Tab `Pending`) |
| :--- | :---: | :---: | :---: | :---: |
| `ContainerRoot` | `3x` *(+2)* | `5x` *(+2)* | **`1x`** *(0)* | **`1x`** *(0)* |
| `TabBar` | `3x` *(+2)* | `5x` *(+2)* | **`1x`** *(0)* | `3x` *(+2)* |
| `FilterPanel` | `3x` *(+2)* | `5x` *(+2)* | **`1x`** *(0)* | `3x`\* *(+2)* |
| `SummaryMetricsBar` | `3x` *(+2)* | `5x` *(+2)* | **`1x`** *(0)* | `3x` *(+2)* |
| `SelectionActionBar` | `3x` *(+2)* | `5x` *(+2)* | `3x` *(+2)* | **`3x`** *(0)* |
| `Total Row Renders` | `800x` *(+400)* | `934x` *(+134)* | **`402x`** *(+2)* | *(+134 untuk 67 row)* |

- **Temuan pada Aksi 1 (Checkbox):**
  - **Broken Mode** melakukan `+400` row render (200 baris × 2) dan me-render ulang seluruh 5 komponen atas (`ContainerRoot`, `TabBar`, `FilterPanel`, `SummaryMetricsBar`, `SelectionActionBar`).
  - **Optimized Mode** hanya melakukan **`+2`** row render (1 baris × 2, **99.5% lebih sedikit** dibanding Broken) dan hanya memperbarui `SelectionActionBar` (`1x → 3x`); 4 komponen lainnya tetap **`1x`**.
- **Temuan pada Aksi 2 (Pindah Tab `Pending`):**
  - **Broken Mode** kembali memicu re-render `ContainerRoot` dan seluruh panel (`3x → 5x`), plus `67 × 2 = +134` row render (`800x → 934x`).
  - **Optimized Mode** menjaga `ContainerRoot` tetap **`1x`** dan `SelectionActionBar` tetap **`3x`** (karena `selectedCountAtom` tidak berubah).
  - **Catatan `FilterPanel: 3x` (\*):** Secara kode (`JotaiGranularityLab.tsx` baris 443–472), `OptimizedFilterPanel` hanya membaca `searchQueryAtom` dan `statusFilterAtom`, bukan `activeTabAtom`. Jika klik murni dilakukan pada tombol tab di `TabBar`, `FilterPanel` tetap **`1x`**; kenaikan ke `3x` terjadi jika status `Pending` dipilih melalui dropdown `Select` di dalam `FilterPanel`.

### B. Benchmark Production (`npm run build && npm run start`, Incognito)

Route `/exp/06-jotai-granularity` (`7.78 kB` page / `230 kB` First Load JS, `0` TS error, `0` ESLint warning) diukur bersih tanpa `React.StrictMode` dev dan tanpa ekstensi browser:

| Metrik | Broken Mode (`Lifted useState`) | Optimized Mode (`Jotai`) | Delta |
| :--- | :---: | :---: | :--- |
| **INP** (Interaction to Next Paint) | `70 ms` | **`44 ms`** | **-37%** |
| **`localhost` Main Thread Time** *(1st party)* | `87.3 ms` | **`25.5 ms`** | **-71%** (~3.4x lebih ringan) |
| **Scripting** | `133 ms` | **`56 ms`** | **-58%** |
| **Rendering** | `91 ms` | **`55 ms`** | **-40%** |
| **Painting** | `121 ms` | **`78 ms`** | **-36%** |
| **Total Row Renders** *(Filter `Pending` + Toggle 1 Checkbox)* | `1068x` | **`201x`** | `200` mount + **`1` baris** |

---

## 3. Rekomendasi Remediasi untuk MKM Production

1. **Pecah Top-Level `useState` Container Menjadi Atom Independen**
   - Pisahkan state seleksi (`checkedSetAtom`), filter (`searchQueryAtom`, `statusFilterAtom`), dan tab aktif (`activeTabAtom`) ke dalam Jotai `<Provider>` per halaman/modul agar komponen container tidak lagi menjadi sumber *re-render cascade*.
2. **Gunakan Derived Per-Row Atom + `Set<string>` untuk Selection Tabel**
   - Ganti `checkedList.includes(id)` ($O(n)$) dengan `Set.has(id)` ($O(1)$) melalui derived atom per baris yang di-memoize (`useMemo(..., [row.id])`) bersama `React.memo` pada komponen baris.
3. **Pisahkan Subscription Derived Metrics & Action Bar**
   - Pastikan panel summary hanya subscribe ke `summaryMetricsAtom` (turunan filter/tab) dan action bar hanya subscribe ke `selectedCountAtom`, sehingga interaksi seleksi tidak memicu re-render pada filter/summary maupun sebaliknya.
