# Analisis Empiris Lab 2: PO Stamping Table Re-render & Referential Instability

- **Eksperimen:** `exp/02-table-rerender` ([TableRerenderLab.tsx](../../src/experiments/02-table-rerender/TableRerenderLab.tsx))
- **Dataset Uji:** 600 baris PO Stamping ([poStampingData.ts](../../src/experiments/02-table-rerender/poStampingData.ts)) dengan `@tanstack/react-table` v8
- **Referensi Terkait:** [exp-02-table-rerender.md](../../case-studies/exp-02-table-rerender.md), `04-scribe-analyst.md`
- **Tanggal Pengujian:** 2026-12-02
- **Skenario Uji:**
  1. `Simulate 10-Step Burst` (5 langkah ketik search `"M"` → `"ME"` → `"MEK"` → `"MEKA"` → `"MEKAR"` diselingi 5× `Parent UI Tick`)
  2. `Select PO 37000012666` (klik tombol `Detail` pada satu baris)
  3. `Search ""` (aksi dengan input search kosong pada 600 baris)

---

## 1. Ringkasan Eksekutif (10 Detik)

- **Masalah:** Pada tabel 600 baris dengan `@tanstack/react-table` v8, definisi `columns`, `tableData`, dan handler `onSelectPo` yang dibuat ulang (*inline*) tanpa memoization serta baris tanpa `React.memo` menyebabkan **seluruh baris yang sedang tampil ikut di-render ulang** di setiap interaksi—termasuk state parent yang sama sekali tidak mengubah isi tabel.
- **Solusi:** Menstabilkan referensi `tableData` dan `columns` dengan `useMemo`, menstabilkan `onSelectPo` dengan `useCallback`, serta membungkus `OptimizedPoTable` dan `OptimizedTableRow` dengan `React.memo`.
- **Dampak Utama:**
  - **10-Step Search + Tick Burst:** Durasi total turun **58,1%** (`730,4 ms → 306,2 ms`, atau **2,39x lebih cepat**; rata-rata `73,04 ms/step → 30,62 ms/step`), dan *Burst Row Commits* turun **100%** (`5.475x → 0x`).
  - **Select PO (`37000012666`):** Durasi turun **85,4%** (`56,3 ms → 8,2 ms`, atau **6,87x lebih cepat**), dan *Row Commits* turun dari **600 baris → tepat 1 baris** (`-99,8%`).
  - **Search `""` (600 baris):** Durasi turun **95,0%** (`28,0 ms → 1,4 ms`, atau **20x lebih cepat**), dengan *Row Commits* turun dari **+600 baris → +0 baris**.

---

## 2. Tabel Perbandingan Data Empiris (Broken vs Optimized)

### A. Skenario 1: `Simulate 10-Step Burst` (Search + 5× Parent UI Tick)

| Metrik Pengukuran | Broken Mode (`Inline Refs`) | Optimized Mode (`Memoized`) | Selisih / Penghematan |
|---|---:|---:|---|
| **10-Step Burst Total** | **730,4 ms** | **306,2 ms** | **-424,2 ms (-58,1% / 2,39x lebih cepat)** |
| **Rata-rata per Step** | **73,04 ms/step** | **30,62 ms/step** | **-42,42 ms/step (-58,1%)** |
| **Burst Row Commits** | **5.475x** | **0x** | **-5.475x (-100%)** |
| **Last Delta (Row Commits)** | **+5.475 rows** | **+0 rows** | **-5.475 rows (-100%)** |
| **Total Row Commits Terakumulasi** | **7.125x** | **600x** | **-6.525x** |
| **Parent UI Tick Count** | 5 | 5 | Sama (5× tick) |

### B. Skenario 2: `Select PO 37000012666` (Klik Tombol `Detail`)

| Metrik Pengukuran | Broken Mode (`Inline Refs`) | Optimized Mode (`Memoized`) | Selisih / Penghematan |
|---|---:|---:|---|
| **Last Action Duration** | **56,3 ms** | **8,2 ms** | **-48,1 ms (-85,4% / 6,87x lebih cepat)** |
| **Last Delta (Row Commits)** | **+600 rows** | **+1 rows** | **-599 rows (-99,8%)** |
| **Total Row Commits** | **2.400x** | **601x** | Hanya 1 baris terpilih yang re-render |

### C. Skenario 3: `Search ""` (600 Baris Aktif)

| Metrik Pengukuran | Broken Mode (`Inline Refs`) | Optimized Mode (`Memoized`) | Selisih / Penghematan |
|---|---:|---:|---|
| **Last Action Duration** | **28,0 ms** | **1,4 ms** | **-26,6 ms (-95,0% / 20x lebih cepat)** |
| **Last Delta (Row Commits)** | **+600 rows** | **+0 rows** | **-600 rows (-100%)** |

### D. Rekaman Chrome DevTools Performance (Trace Pendek ~3 Detik, `Simulate 10-Step Burst`)

| Metrik Chrome DevTools & UI | Broken Mode (`0 ms – 2,75 s`) | Optimized Mode (`0 ms – 3,10 s`) | Selisih / Penghematan |
|---|---:|---:|---|
| **Chrome Scripting (JS)** | **558 ms** | **304 ms** | **-254 ms (-45,5%)** |
| **Chrome Rendering (Layout/Style)** | **361 ms** | **188 ms** | **-173 ms (-47,9%)** |
| **Chrome INP** | 119 ms | 102 ms | -17 ms (-14,3%) |
| **10-Step Burst Total (UI Timer)** | 591,2 ms (`59,12 ms/step`) | 299,2 ms (`29,92 ms/step`) | **-49,4% (~2x lebih cepat)** |
| **Burst Row Commits** | **5.475x** | **0x** | **-100%** |
| **TableShell Renders** | 32x | 11x | -65,6% |

---

## 3. Bedah Teknis: Mengapa Angkanya Bisa Seperti Itu?

### A. Mengapa `Burst Row Commits` di Optimized Mode Bisa `0x` (vs `5.475x` di Broken)?
Pada `handleRun10StepBurst` di [TableRerenderLab.tsx](../../src/experiments/02-table-rerender/TableRerenderLab.tsx#L455-L502), ada 2 jenis step yang dijalankan bergantian:
1. **5× `Parent UI Tick` (`setParentTick(t => t + 1)`):**
   - **Broken Mode:** Parent me-render ulang → `tableData` (hasil `.filter`) dan `handleSelectPo` mendapat referensi baru → `BrokenPoTable` tidak dibungkus `React.memo` dan `columns` dibuat ulang → **seluruh baris yang tampil di-commit ulang** pada setiap tick.
   - **Optimized Mode:** `OptimizedPoTable` dibungkus `React.memo`, sedangkan `tableData` (`useMemo`), `handleSelectPo` (`useCallback`), dan `onRowCommit` (`useCallback`) tidak berubah referensinya → **`OptimizedPoTable` tidak me-render sama sekali (+0 rows)**.
2. **5× `Search` (`"M"` → `"ME"` → `"MEK"` → `"MEKA"` → `"MEKAR"`):**
   - **Broken Mode:** Setiap huruf yang diketik me-render ulang semua baris yang lolos filter (`M`, lalu `ME`, dst.) secara penuh → total terakumulasi **5.475 row commits** dalam 10 step.
   - **Optimized Mode:** Saat daftar menyusut dari 600 baris ke subset yang cocok, baris yang tidak cocok di-*unmount*, sedangkan baris yang tetap bertahan (`key={row.original.id}`) masih memegang **referensi objek `rowData` yang identik** dari `PO_STAMPING_DATASET` dan `isSelected` yang sama (`false`). Comparator `OptimizedTableRow` (`prev.rowData === next.rowData && prev.isSelected === next.isSelected && prev.onRowCommit === next.onRowCommit`) mengembalikan `true` → **0 re-commit** pada baris yang bertahan.

> [!NOTE]
> Meskipun `Burst Row Commits` = `0x` di Optimized Mode, `10-Step Burst Total` tetap mencatat `306,2 ms` (`~30,62 ms/step`) karena setiap `requestAnimationFrame` loop tetap menjalankan `useMemo` filter 600 item, rekonsiliasi `useReactTable`, *unmount* DOM baris yang tersaring keluar, serta render panel parent/telemetry. Di Broken Mode, biaya **5.475 row commits** menambah **+424,2 ms** beban CPU/DOM di atasnya.

### B. Mengapa `Select PO 37000012666` Hanya `+1 rows` di Optimized Mode?
Saat user mengklik `Detail` pada PO `37000012666`:
- `selectedPoId` berubah dari `null` menjadi ID baris tersebut.
- **Broken Mode:** `columns` dibuat ulang inline dan `BrokenTableRow` tanpa `React.memo` memaksa **600 baris** (`8 kolom × 600 = 4.800 sel`) di-commit ulang (`56,3 ms`).
- **Optimized Mode:** `OptimizedPoTable` memang me-render ulang karena `selectedPoId` berubah, tetapi `OptimizedTableRow` membandingkan `prev.isSelected === next.isSelected`. Sebanyak **599 baris** tetap `false === false` (di-skip oleh `React.memo`), dan **hanya 1 baris** (`37000012666`) yang berubah dari `false → true` yang benar-benar di-commit (`8,2 ms`).

---

## 4. Korelasi dengan Aplikasi Produksi MKM & Rekomendasi

### Temuan Kondisi Kode MKM Saat Ini
Berdasarkan pengecekan langsung pada komponen tabel utama MKM:
1. **`Table.tsx` belum menggunakan `useMemo`:**
   - Baris `L2` hanya mengimpor `{ useEffect, useState }`.
   - Pada pemanggilan `useReactTable` (`L135–L137`), `dataSource` diteruskan langsung dan `columns` di-filter secara inline (`columns.filter((v: any) => v !== null && v !== undefined)`), sehingga referensi array `columns` selalu dibuat ulang di setiap render.
   - Objek `state` dan `initialState` juga dibuat langsung di dalam body render tanpa memoization.
2. **Mengapa belum langsung terasa lambat di sebagian halaman:**
   - Mayoritas tabel memakai `serverSide` dengan default `pageSize` / `manualPageSize` = **10 baris**. Karena baris yang diproses `@tanstack/react-table` per render hanya 10 baris, overhead kalkulasi ulang tidak langsung terasa—namun langsung membengkak jika halaman memakai dataset besar (misalnya ratusan baris seperti 600 baris di Lab 2) atau parent sering re-render.
3. **Optimasi baru dilakukan parsial di container berat:**
   - Di `PODetailsContainer.tsx`, sudah terdapat blok `// --- OPTIMIZED DATA PROCESSING START ---` yang menambahkan `useMemo` untuk pemrosesan data dan kolom PO/DTS/Forecast. Namun karena `Table.tsx` tetap melakukan `columns.filter(...)` secara inline di dalamnya, referensi `columns` kembali menjadi baru sebelum masuk ke `useReactTable`.

### Rekomendasi Teknis (Tanpa Mengubah Business Logic)
1. **Memoize `columns.filter`, `state`, dan `initialState` di dalam `Table.tsx`:**
   - Bungkus `columns.filter((v: any) => v !== null && v !== undefined)` dengan `useMemo(..., [columns])` agar optimasi `useMemo` dari container seperti `PODetailsContainer.tsx` tidak batal di dalam `Table.tsx`.
2. **Jangan buat `columns`, `data` hasil `.filter`/`.map`, dan handler `onClick` secara inline** di parent halaman (`purchase-order-stamping` maupun container lain) tanpa `useMemo` / `useCallback`.
3. **Bungkus komponen baris (`<tr>`) dan wrapper `Table` dengan `React.memo`** agar state parent (modal, toast, notifikasi header, atau input filter yang belum di-submit) tidak memaksa baris tabel ikut di-render ulang.
4. **Jaga stabilitas referensi objek `rowData`:** Hindari melakukan spread `{ ...row }` saat memetakan data ke tabel sebelum masuk ke `useReactTable`, karena referensi objek baru akan menggagalkan shallow check `React.memo` pada baris.

---

## 5. Contoh Kode: Broken vs Optimized (`useMemo`, `useCallback`, `React.memo`)

### A. Di Parent / Container (Data Hasil Filter & Action Handler)

**❌ Broken — Referensi `data` dan `onSelectPo` selalu baru tiap parent render:**
```tsx
function PoPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [parentTick, setParentTick] = useState(0);

  // ANTI-PATTERN: array baru dibuat ulang di setiap render,
  // walaupun hanya parentTick yang berubah (searchQuery tetap).
  const tableData = PO_STAMPING_DATASET.filter((row) =>
    row.poNumber.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // ANTI-PATTERN: fungsi baru di setiap render
  const handleSelectPo = (row: PoStampingRow) => {
    setSelectedPo(row);
  };

  return <BrokenPoTable data={tableData} onSelectPo={handleSelectPo} />;
}
```

**✅ Optimized — Referensi `data` dan `onSelectPo` stabil selama dependency tidak berubah:**
```tsx
function PoPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [parentTick, setParentTick] = useState(0);

  // OPTIMIZED: hanya dihitung ulang jika searchQuery berubah.
  // Saat parentTick berubah, referensi tableData tetap sama (===).
  const tableData = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return PO_STAMPING_DATASET.filter((row) =>
      !q ? true : row.poNumber.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  // OPTIMIZED: referensi fungsi stabil lintas render
  const handleSelectPo = useCallback((row: PoStampingRow) => {
    setSelectedPo(row);
  }, []);

  return <OptimizedPoTable data={tableData} onSelectPo={handleSelectPo} />;
}
```

---

### B. Di Komponen Tabel (`Table.tsx` MKM & `@tanstack/react-table`)

**❌ Broken — `columns.filter(...)` dan `state` dibuat inline di body render:**
```tsx
function Table({ dataSource, columns, pageSize = 10, ...props }: TableProps) {
  // ANTI-PATTERN (seperti Table.tsx L135-L137):
  // columns.filter(...) menghasilkan array baru di setiap render,
  // dan objek state/initialState selalu berupa referensi baru.
  const table = useReactTable({
    data: dataSource,
    columns: columns.filter((v: any) => v !== null && v !== undefined),
    state: { pagination: { pageIndex: 0, pageSize } },
    initialState: { pagination: { pageIndex: 0, pageSize } },
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <tbody>
      {table.getRowModel().rows.map((row) => (
        <BrokenTableRow key={row.id} row={row} />
      ))}
    </tbody>
  );
}
```

**✅ Optimized — `useMemo` untuk `columns`, `state`, `initialState` + `React.memo` untuk Table & Row:**
```tsx
const Table = React.memo(function Table({
  dataSource,
  columns,
  pageSize = 10,
}: TableProps) {
  // OPTIMIZED: referensi array columns terjaga selama prop columns tidak berubah
  const safeColumns = useMemo(
    () => columns.filter((v: any) => v !== null && v !== undefined),
    [columns]
  );

  // OPTIMIZED: referensi objek state/initialState stabil
  const tableState = useMemo(
    () => ({ pagination: { pageIndex: 0, pageSize } }),
    [pageSize]
  );

  const table = useReactTable({
    data: dataSource,
    columns: safeColumns,
    state: tableState,
    initialState: tableState,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <tbody>
      {table.getRowModel().rows.map((row) => (
        <OptimizedTableRow
          key={row.original.id}
          row={row}
          rowData={row.original}
          isSelected={row.original.id === selectedPoId}
        />
      ))}
    </tbody>
  );
});

// OPTIMIZED: hanya baris yang rowData atau isSelected-nya berubah yang ikut commit ulang
const OptimizedTableRow = React.memo(
  function OptimizedTableRow({ row, isSelected }: TableRowProps) {
    return (
      <tr className={isSelected ? "bg-blue-50" : ""}>
        {row.getVisibleCells().map((cell) => (
          <td key={cell.id}>
            {flexRender(cell.column.columnDef.cell, cell.getContext())}
          </td>
        ))}
      </tr>
    );
  },
  (prev, next) =>
    prev.rowData === next.rowData && prev.isSelected === next.isSelected
);
```

> [!TIP]
> **Kapan `useMemo` perlu dipakai?** Gunakan `useMemo` pada array/objek turunan (`columns`, `data` hasil `.filter`/`.map`, `state` tabel) yang diteruskan ke komponen berat seperti `@tanstack/react-table` atau komponen anak yang dibungkus `React.memo`. Jika komponen anak tidak dibungkus `React.memo`, `useMemo` pada props tidak akan menghentikan re-render anak saat parent render ulang.
