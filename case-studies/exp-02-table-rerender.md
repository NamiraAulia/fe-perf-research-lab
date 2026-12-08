# Case Study: PO Stamping Table Re-render & Referential Instability

- **Slug / Route:** `/exp/02-table-rerender`
- **Tanggal:** 2026-12-02
- **Stack Terkait:** Next.js 14 (Pages Router), TypeScript, `@tanstack/react-table` v8, React 18 (`useMemo`, `useCallback`, `React.memo`), Tailwind CSS

## 1. Ringkasan 10 Detik
- **Masalah:** Di halaman PO Stamping (600 baris), mendefinisikan `columns`, `filteredRows`, dan handler `onSelectPo` secara inline tanpa memoization membuat setiap perubahan state di parent (misal notification tick atau ketik `Search`) memicu re-render seluruh 600 baris tabel.
- **Solusi:** Menstabilkan referensi dengan `useMemo` (`columns`, `filteredRows`), `useCallback` (`onSelectPo`), dan membungkus `PoTable` serta `PoTableRow` dengan `React.memo`.
- **Dampak Utama:** Pada pengujian `next start` (600 baris), **Optimized Mode** memangkas durasi `10-Step Search + Tick Burst` sebesar **58,1%** (`730,4 ms → 306,2 ms`) dengan `Burst Row Commits` turun **100%** (`5.475x → 0x`), memangkas aksi `Select PO` sebesar **85,4%** (`56,3 ms → 8,2 ms`; `+600 rows → +1 rows`), dan memangkas `Search ""` sebesar **95,0%** (`28,0 ms → 1,4 ms`; `+600 rows → +0 rows`).

## 2. Akar Masalah (Root Cause)
1. **Referential Instability pada Props Tabel:**
   - Dalam JavaScript/React, array literal (`buildPoColumns(...)`), hasil `.filter(...)`, dan arrow function inline (`(row) => setSelectedPo(row)`) selalu menghasilkan **referensi memori baru** (`prev !== next`) di setiap render parent.
   - `@tanstack/react-table` v8 menerima `data` dan `columns` baru setiap kali parent render, sehingga model row dan sel dievaluasi ulang.
2. **Tidak Ada Render Boundary (`React.memo`):**
   - Tanpa `React.memo` di level `<PoTable>` dan `<PoTableRow>`, state yang tidak berhubungan dengan isi tabel (seperti `Parent UI Tick (+1)` atau input form filter sebelum tombol `Show` ditekan) tetap memaksa React me-render seluruh 600 komponen `<tr>` dan seluruh selnya (`8 kolom × 600 baris = 4.800 sel`).

## 3. Bukti Empiris (`next build` & `next start`)

### Build Audit (`npm run build` — Next.js 14.2.35)
| Route / Metrik | Nilai Terukur |
|---|---:|
| `/exp/02-table-rerender` (Page Size) | `17.1 kB` |
| `/exp/02-table-rerender` (First Load JS) | `99.5 kB` |
| `First Load JS shared by all` | `83.7 kB` |
| `next start -p 3005` Startup | `Ready in 219ms` |

### Runtime Audit (`Simulate 10-Step Burst`, `Select PO`, & `Search ""` pada `next start`)
| Metrik | Broken Mode | Optimized Mode | Selisih / Catatan |
|---|---:|---:|---|
| `10-Step Burst` total (`ms`) | `730.4 ms` (`73.04 ms/step`) | `306.2 ms` (`30.62 ms/step`) | **-58,1%** (**2,39x lebih cepat**) |
| `Burst Row Commits` (`10-Step Burst`) | `5,475x` (`+5,475 rows`) | `0x` (`+0 rows`) | **-100%** wasted row commits |
| `Select PO 37000012666` duration & delta | `56.3 ms` (`+600 rows`) | `8.2 ms` (`+1 rows`) | **-85,4%** waktu; hanya 1 baris re-render |
| `Search ""` (600 baris) duration & delta | `28.0 ms` (`+600 rows`) | `1.4 ms` (`+0 rows`) | **-95,0%** waktu; 0 baris re-render |

## 4. Perbandingan Kode (Broken vs Optimized)

**Broken Mode (`BrokenPoTable` & parent):**
```tsx
// Referensi baru setiap render
const tableData = computeFilteredRows();
const handleSelectPo = (row: PoStampingRow) => setSelectedPo(row);

// Di dalam BrokenPoTable (tanpa React.memo):
const columns = buildPoColumns(onSelectPo, selectedPoId);
// Setiap render: seluruh 600 <BrokenTableRow /> ikut commit ulang
```

**Optimized Mode (`OptimizedPoTable` & `OptimizedTableRow`):**
```tsx
const tableData = useMemo(computeFilteredRows, [
  searchQuery,
  appliedSupplier,
  appliedStatus,
]);
const handleSelectPo = useCallback((row: PoStampingRow) => setSelectedPo(row), []);

const OptimizedPoTable = React.memo(function OptimizedPoTable(...) {
  const columns = useMemo(
    () => buildPoColumns(onSelectPo, selectedPoId),
    [onSelectPo, selectedPoId]
  );
  // OptimizedTableRow dibungkus React.memo dengan comparator rowData === next.rowData
});
```

## 5. Trade-off & Decision Matrix
- **Gunakan jika:** Tabel menampilkan ratusan hingga ribuan baris dengan sel kompleks (badge, button aksi, formatting tanggal) atau berada satu halaman dengan filter bar, timer/polling, dan input pencarian live.
- **Hindari / Hati-hati jika:** Tabel sangat kecil (< 20 baris statis) atau `rowData` selalu di-clone (`{ ...row }`) di setiap render sehingga shallow comparator `React.memo` selalu gagal dan hanya menambah overhead perbandingan props.
