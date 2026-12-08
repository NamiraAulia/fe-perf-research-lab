# Case Study: `exp/08-query-waterfall` — Sequential Query Waterfall vs Parallel `useQueries`

- **Slug / Route:** `/exp/08-query-waterfall`
- **Domain:** Halaman Dashboard / **Plan DTS** (`Plant Master`, `Supplier Filter Options`, `PO Summary Stats`, `Plan DTS Rows`)

---

## 1. Masalah (Bottleneck di Aplikasi Nyata)
Pada halaman dashboard atau *Plan DTS* yang membutuhkan beberapa data sekaligus (`Plant Master`, `Supplier Options`, `PO Summary`, dan `Plan DTS Rows`), developer sering merangkai `useQuery` secara berurutan menggunakan `enabled: Boolean(prevQuery.data)` meskipun payload antar-query tersebut sebenarnya **independen** (tidak saling membutuhkan hasil satu sama lain; `summary` dan `dts` hanya butuh parameter `period` yang sudah ada sejak awal).

Secara default, TanStack Query menjalankan beberapa `useQuery` secara paralel, namun rantai `enabled` buatan tersebut membuat browser harus menunggu request pertama selesai sebelum memulai request kedua, ketiga, dan keempat (*sequential request waterfall*):
- **Broken Mode (Estimasi):** `260 ms + 320 ms + 380 ms + 300 ms ≈ 1.260 ms` total waktu tunggu.
- **Optimized Mode (Estimasi):** Keempat query dijalankan serentak di `t = 0 ms` via `useQueries()`, sehingga total waktu tunggu mengikuti query paling lambat (`~380 ms`).

---

## 2. Implementasi Side-by-Side

| Aspek | Broken Mode | Optimized Mode |
| --- | --- | --- |
| Pola TanStack Query | 4 `useQuery` berantai (`enabled: !!prev.data`) | `useQueries({ queries: [...] })` paralel |
| Waktu Mulai Request | Bertahap / bergantian (tangga) | Serentak di `~0 ms` |
| Hasil Uji Lab (`localhost:3000`) | **`1.285 ms`** (`4 / 4` queries done) | **`386 ms`** (`4 / 4` queries done, **`-70.0%`**) |
| Business Logic & Output UI | Identik | Identik |

*(Detail potongan kode & analisis teknis lengkap ada di `agents/reports/exp-08-query-waterfall-analysis.md`.)*

---

## 3. Cara Uji
1. Buka `/exp/08-query-waterfall` setelah `npm run build && npm run start`.
2. Di **Broken Mode**, klik **Jalankan Fetch Ulang (Cold Load)** dan amati batang timeline yang berbentuk tangga serta `Total Load Time`.
3. Pindah ke **Optimized Mode**, klik **Jalankan Fetch Ulang (Cold Load)**, dan bandingkan `Total Load Time` serta posisi start keempat batang timeline.

---

## 4. Trade-off & Catatan
- **Kapan tetap pakai `enabled` berantai?** Hanya jika Request B benar-benar membutuhkan parameter dari payload Request A (misalnya `plantId` hasil dari `/api/me` yang belum tersedia sebelumnya).
- Jika keduanya hanya bergantung pada parameter URL/filter yang sudah ada sejak awal (seperti `period`), selalu jalankan secara paralel.
