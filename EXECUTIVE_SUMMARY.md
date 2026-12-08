# Executive Summary: FE Perf Research Lab (`mkm-web` Adoption Roadmap)

Dokumen ini merangkum hasil riset empiris **Lab 01–08** pada `fe-perf-research-lab` (Next.js 14 Pages Router, `npm run build` + `npm run start`) beserta peta prioritas penerapannya ke aplikasi produksi `mkm-web`.

> **Prinsip Pengujian:** Seluruh eksperimen membandingkan **Broken Mode** vs **Optimized Mode** tanpa mengubah business logic (*Zero Business Logic Mutation*), diverifikasi melalui audit Chrome DevTools (`next start`) dan skrip otomatis Playwright + Chrome DevTools Protocol (CDP) di [scripts/bench.mjs](scripts/bench.mjs).

---

## 1. Ringkasan Eksekutif

- **Temuan Utama:** Sebagian besar keluhan lambat dan beban server pada aplikasi ERP seperti `mkm-web` bukan disebabkan oleh satu sumber tunggal, melainkan kombinasi dari **initial JS scripting berat (`1,370–1,509 ms` pada halaman `purchase-order-stamping`)**, **refetch API berlebih akibat konfigurasi cache default**, **polling di komponen shell global**, serta **re-render cascade pada container, tabel, form, dan store global**.
- **Dampak Gabungan Setelah Optimasi:**
  - **Beban Request & Latensi Jaringan:** Request burst multi-user turun **`-48.8%`** (`80 -> 41` request; cumulative network time `-76.0%`), dan loading halaman multi-query paralel turun **`-69.8%`** (`1,272 ms -> 384 ms`).
  - **Beban Bundle Awal:** First Load JS halaman list dengan modal/drawer berat turun **`-77.1%`** (`389 kB -> 88.9 kB` pada hasil `next build` Lab 3) dan JS transfer turun **`-74.7%`** (`402.9 KB -> 102.0 KB`).
  - **Eksekusi Main Thread (CDP `ScriptDuration`):** Penurunan terbesar tercatat pada form 32 fields (**`-96.6%`**, `884.58 ms -> 30.46 ms`), tabel 600 baris (**`-91.1%`**, `328.78 ms -> 29.25 ms`), polling header (**`-72.0%`**, `69.45 ms -> 19.46 ms`), dan container state atomik (**`-66.5%`**, `13.42 ms -> 4.49 ms`).

---

## 2. Roadmap Prioritas Adopsi `mkm-web` (Effort vs Impact)

Pemetaan berikut mengurutkan 8 eksperimen ke target komponen nyata di `mkm-web` agar tim dapat mengambil dampak tercepat dengan risiko paling kecil terlebih dahulu.

### Tier 1 — Quick Wins (Effort Rendah, Dampak Tinggi)

Perubahan terlokalisasi dalam 1 file/konfigurasi atau hook tanpa mengubah struktur UI.

| Lab | Target Halaman / Komponen `mkm-web` | Akar Masalah | Solusi Teruji | Dampak Utama |
| --- | --- | --- | --- | --- |
| **Lab 01** | Global `_app` (`QueryClient`) — berdampak ke `purchase-order-stamping` & navigasi `List -> Detail -> Back` | `new QueryClient()` memakai default `staleTime: 0`, `refetchOnWindowFocus: true`, `retry: 3`, memicu refetch ganda dan ~2x beban query DB | Bungkus inisialisasi dengan `useState(() => new QueryClient({ defaultOptions }))` (`staleTime: 30s`, `refetchOnWindowFocus: false`, `retry: 1`) | Burst 20 user: burst req `-50.6%` (`81 -> 40` di laporan lab; `80 -> 41` di bench otomatis), wall time `12.1s -> 6.0s` |
| **Lab 07** | Global Auth & Shell (`HeaderMenu`, `SessionTimeout`, `LoginContainer`, `PlantRoleSummary`, `interceptor.ts`) | Memanggil `useAppStore()` tanpa selector atau inline object selector tanpa `useShallow` memicu re-render saat state lain / silent token refresh berubah | Gunakan atomic selector (`s => s.userType`), `useShallow` untuk multi-field, dan `s => s.actions` yang referensinya statis | Total renders `-36.4%` (`11x -> 7x`), `TaskDuration` `-76.3%`, DevTools `Scripting` `-29.7%` (`37 ms -> 26 ms`), `INP` `-14.0%` (`43 ms -> 37 ms`) |
| **Lab 08** | Halaman Dashboard / `Plan DTS` (`Plant Master`, `Supplier`, `PO Summary`, `Plan DTS`) | Rantai `enabled: Boolean(prev.data)` pada 4 query independen membuat latensi menumpuk sekuensial | Jalankan paralel via `useQueries()` di `t = 0 ms`; pertahankan `enabled` hanya jika payload sebelumnya memang dibutuhkan sebagai parameter | Total load time `-70.0%` (`1,285 ms -> 386 ms` manual; `1,272 ms -> 384 ms` di bench otomatis) |

### Tier 2 — Targeted Component Optimization (Effort Sedang, Dampak Tinggi)

Membutuhkan pemecahan komponen atau penambahan memoization di komponen bersama.

| Lab | Target Halaman / Komponen `mkm-web` | Akar Masalah | Solusi Teruji | Dampak Utama |
| --- | --- | --- | --- | --- |
| **Lab 03** | `purchase-order-stamping` & halaman list dengan `antd` Modal/Drawer/Export berat (audit MKM: `Scripting 1,370–1,509 ms`) | Static import modal/drawer dan ikon `antd` masuk ke chunk entry halaman meski baru dipakai setelah klik | `next/dynamic(..., { ssr: false })` + conditional mount (`{isOpen && <Modal />}`) + `prefetch={false}` di link antar-mode | First Load JS `-77.1%` (`389 kB -> 88.9 kB`), JS transfer `-74.7%` (`402.9 KB -> 102.0 KB`), route size `-99.3%` |
| **Lab 05** | `HeaderMenu` (baris 69 — polling notifikasi tiap `3000 ms`) | `useInfiniteQuery` di root `HeaderMenu` memicu full subtree re-render 12 menu navigasi + payload multi-page setiap 3 detik (tetap re-render meski ada mitigasi parsial `!openPopover` + `slice(0, 1)`) | Isolasi ke leaf `<NotificationBell />`, polling count ringan via `useQuery`, dan lazy-mount `useInfiniteQuery` saat popover dibuka (`enabled: open`) | `HeaderMenu Root` render `-96.9%` (`32x -> 1x` di bench; `45x -> 1x` di laporan lab), `ScriptDuration` `-72.0%` |
| **Lab 02** | Komponen bersama `Table.tsx` (`L135–L137`) & `PODetailsContainer.tsx` | `columns.filter(...)`, `state`, dan `initialState` dibuat inline di `Table.tsx` sehingga membatalkan `useMemo` di container; berdampak besar jika `pageSize` / dataset tumbuh melampaui 10 baris | Memoize `columns.filter`, `state`, `initialState` di `Table.tsx` + `useMemo`/`useCallback` di parent + `React.memo` baris tabel dengan referensi `rowData` stabil | Row commits `-74.7%` (`7,125x -> 1,800x`), `ScriptDuration` `-91.1%` (`328.78 ms -> 29.25 ms`) pada simulasi 600 baris |

### Tier 3 — Architectural Refactor (Effort Lebih Besar, Dampak Tinggi di Layar Interaksi Berat)

Mengubah arsitektur state pada halaman form panjang atau container dengan multi-select kompleks.

| Lab | Target Halaman / Komponen `mkm-web` | Akar Masalah | Solusi Teruji | Dampak Utama |
| --- | --- | --- | --- | --- |
| **Lab 04** | Halaman Form PO / Stamping skala besar (`react-final-form` 32+ fields `antd`) | `<Form>` tanpa prop `subscription` me-re-render seluruh form, semua field, dan summary footer pada setiap keystroke | `<Form subscription={{ submitting: true }}>` + `MemoizedField` dengan `<Field subscription={{ value: true, error: true, touched: true }}>` + `<FormSpy>` untuk footer/submit | `Form Root` render `23x -> 4x` (`-82.6%`), `ScriptDuration` `-96.6%` (`884.58 ms -> 30.46 ms`), `TaskDuration` `-81.2%` |
| **Lab 06** | `SubmitDeliveryContainer`, `PlanDTS`, `POContainer` | State UI (`activeTab`, `searchQuery`, `statusFilter`, `checkedList: string[]`) ditaruh bersama di top-level `useState` dengan lookup `includes()` $O(n)$, menyebabkan centang 1 baris me-render seluruh 200 baris | Pecah state container ke atom Jotai per-domain dalam `<Provider>` + `checkedSetAtom` (`Set<string>` $O(1)$) + derived per-row atom yang di-memoize | Toggle 1 baris hanya render `1` baris (`400x -> 201x` total termasuk mount), `ScriptDuration` `-66.5%`, DevTools `INP` `-37%` (`70 ms -> 44 ms`) |

---

## 3. Data Empiris Automated Benchmark Terbaru

Hasil median dari **3x eksekusi per mode** dalam mode Chrome headless bersih via Playwright + CDP terhadap production build (`http://localhost:3099`, timestamp `2026-12-08T03:27:09.267Z`, tersimpan di [benchmarks/latest.json](benchmarks/latest.json)).

| Lab | Metrik Spesifik Domain (Broken -> Optimized) | `ScriptDuration` (Broken -> Opt) | `TaskDuration` (Broken -> Opt) | `CLS` (Broken / Opt) |
| --- | --- | --- | --- | --- |
| **Lab 01** | HTTP Req: `80` -> **`41`** (`-48.8%`) \| Net Time: `409,480 ms` -> **`98,396 ms`** (`-76.0%`) | `549.75 ms` -> **`249.52 ms`** (`-54.6%`) | `1,225.51 ms` -> **`525.09 ms`** (`-57.2%`) | `0.02` / **`0.01`** |
| **Lab 02** | Row Commits: `7,125x` -> **`1,800x`** (`-74.7%`) | `328.78 ms` -> **`29.25 ms`** (`-91.1%`) | `687.83 ms` -> **`139.88 ms`** (`-79.7%`) | `0` / `0` |
| **Lab 03** | JS Transfer: `402.9 KB` -> **`102.0 KB`** (`-74.7%`) | `31.14 ms` -> **`23.29 ms`** (`-25.2%`) | `73.95 ms` -> **`55.96 ms`** (`-24.3%`) | `0` / `0` |
| **Lab 04** | FormRoot / SupplierName: `23x / 23x` -> **`4x / 2x`** (`-82.6% / -91.3%`) | `884.58 ms` -> **`30.46 ms`** (`-96.6%`) | `1,666.22 ms` -> **`314.08 ms`** (`-81.2%`) | `0` / `0` |
| **Lab 05** | HeaderRoot Renders: `32x` -> **`1x`** (`-96.9%`) | `69.45 ms` -> **`19.46 ms`** (`-72.0%`) | `144.90 ms` -> **`81.62 ms`** (`-43.7%`) | `0.12` / `0.12` |
| **Lab 06** | Row Renders (incl. 200 mount): `400x` -> **`201x`** (`+200 -> +1` saat toggle) \| Root: `2x -> 1x` | `13.42 ms` -> **`4.49 ms`** (`-66.5%`) | `138.22 ms` -> **`76.00 ms`** (`-45.0%`) | `0.13` / `0.13` |
| **Lab 07** | Total / SessionTimeout: `11x / 2x` -> **`7x / 1x`** (`-36.4% / -50.0%`) | `8.06 ms` -> **`6.22 ms`** (`-22.8%`) | `78.84 ms` -> **`18.72 ms`** (`-76.3%`) | `0.02` / `0.02` |
| **Lab 08** | Total Load Time: `1,272 ms` -> **`384 ms`** (`-69.8%`) | `21.84 ms` -> `22.37 ms` (`+2.4%`) | `148.32 ms` -> **`113.21 ms`** (`-23.7%`) | `0` / `0` |

> [!NOTE]
> Lab 05 (`CLS 0.12`) dan Lab 06 (`CLS 0.13`) mencatat nilai layout shift yang identik antara Broken dan Optimized Mode karena pergeseran layout awal berasal dari wrapper UI Ant Design/banner metrik yang sama di kedua mode, bukan dari teknik optimasinya. Untuk metrik interaksi manual tambahan seperti `INP`, lihat masing-masing laporan analisis di bawah.

---

## 4. Catatan Tambahan Audit Search `mkm-web` (Best Practice Tanpa Lab Baru)

Berdasarkan inspeksi langsung pola pencarian di `mkm-web`:
- Mayoritas pencarian dan filter berjalan **server-side** (`handleChangeGlobalFilter` -> update `queryKey` TanStack Query -> fetch `10–50` baris), dan komponen `Table.tsx` sudah memiliki `debounce = 500` ms bawaan. Karena itu, eksperimen tambahan seperti **list virtualization 2.000+ baris** maupun **`useDeferredValue` client-side filter** belum menjadi prioritas untuk kondisi `mkm-web` saat ini.
- Sebagai gantinya, terdapat dua perbaikan ringan (*engineering hygiene*) yang disarankan diterapkan langsung saat menyentuh modul terkait:
  1. **Meneruskan `signal` Pembatalan Request (`AbortController`):** Saat ini belum ada penggunaan `AbortController`/`signal` di `src/modules/`. Meneruskan `signal` dari parameter `queryFn({ signal })` TanStack Query ke konfigurasi Axios (`{ signal }`) akan membatalkan request lama yang masih *in-flight* ketika user mengganti filter, menutup modal, atau berpindah halaman di jaringan lambat.
  2. **Menyeragamkan Hook Debounce di Luar `Table.tsx`:** Beberapa modal/container masih menulis timer manual `useRef` + `clearTimeout` (`DataViewContainer.tsx`, `ModalUploadContainer.tsx`, `ModalGenerateEdnContainer.tsx`). Ekstraksi ke satu reusable hook `useDebouncedValue` (dengan cleanup otomatis saat unmount) mencegah duplikasi dan risiko *memory leak*/pemanggilan state setelah modal ditutup.

---

## 5. Indeks Dokumentasi Lengkap

- **Skrip & Data Benchmark:** [scripts/bench.mjs](scripts/bench.mjs) · [benchmarks/latest.json](benchmarks/latest.json)
- **Lab 01 — Query Cache:** [Case Study](case-studies/exp-01-query-cache.md) · [Laporan Teknis](agents/reports/exp-01-query-cache-analysis.md)
- **Lab 02 — Table Re-render:** [Case Study](case-studies/exp-02-table-rerender.md) · [Laporan Teknis](agents/reports/exp-02-table-rerender-analysis.md)
- **Lab 03 — Bundle Splitting:** [Case Study](case-studies/exp-03-bundle-splitting.md) · [Laporan Teknis](agents/reports/exp-03-bundle-splitting-analysis.md)
- **Lab 04 — Form Re-render:** [Case Study](case-studies/exp-04-form-rerender.md) · [Laporan Teknis](agents/reports/exp-04-form-rerender-analysis.md)
- **Lab 05 — Polling Isolation:** [Case Study](case-studies/exp-05-polling-isolation.md) · [Laporan Teknis](agents/reports/exp-05-polling-isolation-analysis.md)
- **Lab 06 — Jotai Granularity:** [Case Study](case-studies/exp-06-jotai-granularity.md) · [Laporan Teknis](agents/reports/exp-06-jotai-granularity-analysis.md)
- **Lab 07 — Zustand Selector:** [Case Study](case-studies/exp-07-zustand-selector.md) · [Laporan Teknis](agents/reports/exp-07-zustand-selector-analysis.md)
- **Lab 08 — Query Waterfall:** [Case Study](case-studies/exp-08-query-waterfall.md) · [Laporan Teknis](agents/reports/exp-08-query-waterfall-analysis.md)
