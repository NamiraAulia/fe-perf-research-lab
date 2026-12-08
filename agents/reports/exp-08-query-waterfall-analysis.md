# Engineering Analysis Report: Lab 8 — Sequential Query Waterfall vs Parallel `useQueries`

**Target Audit:** Halaman Dashboard / **Plan DTS** (`Plant Master`, `Supplier Filter Options`, `PO Summary Stats`, `Plan DTS Rows`)  
**Lab Reference:** `/exp/08-query-waterfall` (`src/experiments/08-query-waterfall/QueryWaterfallLab.tsx`, `src/experiments/08-query-waterfall/waterfallApi.ts`)

---

## 1. Akar Masalah (Root Cause)

Pada halaman dashboard atau *Plan DTS* yang membutuhkan beberapa sumber data sekaligus, developer sering merangkai `useQuery` secara berurutan menggunakan `enabled: Boolean(prevQuery.data)` meskipun payload antar-query tersebut sebenarnya **independen**:
- `fetchPlantMaster` (`260 ms`) — tanpa parameter dari query lain.
- `fetchSupplierFilterOptions` (`320 ms`) — tanpa parameter dari query lain.
- `fetchPoSummaryStats(period)` (`380 ms`) — hanya butuh `period` yang sudah tersedia sejak awal.
- `fetchPlanDtsSchedule(period)` (`300 ms`) — hanya butuh `period` yang sudah tersedia sejak awal.

Secara default, **TanStack Query selalu menjalankan beberapa `useQuery` secara paralel (serentak)**. Namun karena opsi `enabled: Boolean(prevQuery.data)` dipasang berantai, TanStack Query **menahan** query ke-2, ke-3, dan ke-4 hingga query di atasnya selesai (`data` terisi), sehingga tercipta *sequential request waterfall* (efek tangga).

### Contoh Case dari Kode (`QueryWaterfallLab.tsx`)

- **Broken Mode (`BrokenWaterfallWorkspace`, baris 253–297):**
  ```tsx
  const plantsQuery = useQuery({
    queryKey: ["waterfall-broken", "plants", runId],
    queryFn: fetchPlantMaster,
  });

  const suppliersQuery = useQuery({
    queryKey: ["waterfall-broken", "suppliers", runId],
    queryFn: fetchSupplierFilterOptions,
    enabled: Boolean(plantsQuery.data), // menunggu plants selesai
  });

  const summaryQuery = useQuery({
    queryKey: ["waterfall-broken", "summary", period, runId],
    queryFn: () => fetchPoSummaryStats(period),
    enabled: Boolean(suppliersQuery.data), // menunggu suppliers selesai
  });

  const dtsQuery = useQuery({
    queryKey: ["waterfall-broken", "dts", period, runId],
    queryFn: () => fetchPlanDtsSchedule(period),
    enabled: Boolean(summaryQuery.data), // menunggu summary selesai
  });
  ```

- **Optimized Mode (`OptimizedParallelWorkspace`, baris 299–341):**
  ```tsx
  const [plantsQuery, suppliersQuery, summaryQuery, dtsQuery] = useQueries({
    queries: [
      {
        queryKey: ["waterfall-opt", "plants", runId],
        queryFn: fetchPlantMaster,
      },
      {
        queryKey: ["waterfall-opt", "suppliers", runId],
        queryFn: fetchSupplierFilterOptions,
      },
      {
        queryKey: ["waterfall-opt", "summary", period, runId],
        queryFn: () => fetchPoSummaryStats(period),
      },
      {
        queryKey: ["waterfall-opt", "dts", period, runId],
        queryFn: () => fetchPlanDtsSchedule(period),
      },
    ],
  });
  ```

---

## 2. Validasi Empiris di `fe-perf-research-lab`

Pengujian dilakukan pada `/exp/08-query-waterfall` (`localhost:3000`) menggunakan tombol **Jalankan Fetch Ulang (Cold Load)** untuk periode `2026-Q2`:

| Metrik | Broken Mode (`Sequential Waterfall`) | Optimized Mode (`Parallel useQueries`) | Delta / Dampak |
| --- | :---: | :---: | --- |
| **Pola Eksekusi** | `Sequential` (bertangga) | `Parallel` (serentak di `~0 ms`) | Tidak saling menunggu |
| **Queries Done** | `4 / 4` | `4 / 4` | Output UI identik (`SharedPlanDtsView`) |
| **Estimasi Teoritis** | `260 + 320 + 380 + 300 ≈ 1.260 ms` | Mengikuti query terlama (`~380 ms`) | — |
| **Total Load Time (Terukur)** | **`1.285 ms`** | **`386 ms`** | **`-70.0%`** (~3,3× lebih cepat) |

**Dampak nyata ke UX:**
- Di **Broken Mode**, waktu tunggu menumpuk menjadi penjumlahan seluruh latensi API sehingga kartu ringkasan PO dan tabel *Plan DTS* tertahan paling akhir.
- Di **Optimized Mode**, keempat request ditembak bersamaan pada `t = 0 ms`, sehingga total waktu muat halaman hanya dibatasi oleh request yang paling lambat (`~386 ms`).

---

## 3. Rekomendasi Remediasi untuk MKM Production

1. **Hapus Rantai `enabled` pada Query Independen:**
   - Pada halaman dashboard, *Plan DTS*, maupun halaman lain yang memuat master data + summary + tabel sekaligus, jalankan seluruh query independen secara paralel via `useQueries()` atau beberapa `useQuery` tanpa `enabled: !!prev.data`.
2. **Gunakan `enabled` Berantai Hanya untuk Dependensi Data Nyata:**
   - Pertahankan `enabled: Boolean(prev.data)` **hanya** jika Request B benar-benar membutuhkan parameter dari payload Request A (misalnya `plantId` hasil `/api/me` yang belum tersedia di state/URL awal).
3. **Hindari *Component Waterfall*:**
   - Jangan memblokir render child component dengan `if (queryA.isLoading) return <Spinner />` jika child tersebut melakukan `useQuery` yang sebenarnya independen dari `queryA`.
