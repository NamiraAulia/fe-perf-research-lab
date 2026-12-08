# Analisis Empiris Lab 1: TanStack Query v4 Cache Wipe & Multi-User Burst

- **Eksperimen:** `exp/01-query-cache` ([QueryCacheLab.tsx](../../src/experiments/01-query-cache/QueryCacheLab.tsx))
- **Endpoint Uji:** `/api/items` ([items.ts](../../src/pages/api/items.ts))
- **Referensi Terkait:** [exp-01-query-cache.md](../../case-studies/exp-01-query-cache.md), `04-scribe-analyst.md`
- **Tanggal Pengujian:** 2026-12-02
- **Skenario Uji:** Simulasi Burst 20 User Bersamaan (`Simulate 20 Users Burst`) menjalankan 5 langkah alur kerja MKM (`Open PO List -> Open PO Detail -> Back to PO List -> Switch Tab -> Parent UI Tick`)

---

## 1. Ringkasan Eksekutif (10 Detik)

- **Masalah:** Pada skala 1 user, `staleTime: 0` dan `refetchOnWindowFocus: true` terasa "aman-aman saja" karena tiap request hanya ~400 ms. Namun saat **20 user bekerja bersamaan**, konfigurasi Broken memicu **81 HTTP requests** dalam satu burst (**83 total** termasuk mount UI) dengan total beban jaringan kumulatif **214.385 ms** dan waktu tunggu selesai **12,1 detik**.
- **Solusi:** Menggunakan `useState(() => new QueryClient(...))` agar cache stabil + `staleTime: 30_000` + `refetchOnWindowFocus: false` + `keepPreviousData: true`.
- **Dampak Utama:** Jumlah request burst turun **50,6%** (`81 -> 40` HTTP reqs), beban *List* turun **68,3%** (`63 -> 20`), cumulative network time turun **57,3%** (`214.385 ms -> 91.485 ms`), dan wall-clock time selesai **2x lebih cepat** (`12,1s -> 6,0s`).

---

## 2. Tabel Perbandingan Data Empiris (20 Users Burst)

| Metrik Pengukuran | Broken Mode | Optimized Mode | Selisih / Penghematan |
|---|---:|---:|---|
| **Burst HTTP Requests (20 Users)** | **81 reqs** | **40 reqs** | **-41 reqs (-50,6%)** |
| **Total Panel HTTP Requests** | **83 reqs** | **40 reqs** | **-43 reqs (-51,8%)** |
| — Request List (`/api/items` list) | **63 reqs** | **20 reqs** | **-43 reqs (-68,3%)** |
| — Request Detail (`/api/items?id=...`) | **20 reqs** | **20 reqs** | **0 reqs (0%)** |
| **Avg Latency / Request (Panel)** | **2.583 ms** | **2.287 ms** | **-296 ms (-11,5%)** |
| **Avg Latency / Request (Burst)** | **2.637 ms** | **2.287 ms** | **-350 ms (-13,3%)** |
| **Total Network Time (Kumulatif)** | **214.385 ms** | **91.485 ms** | **-122.900 ms (-57,3%)** |
| **Wall Time (Waktu Selesai 20 Users)** | **12,1 detik** | **6,0 detik** | **-6,1 detik (-50,4% / 2,02x lebih cepat)** |

> [!NOTE]
> Perbedaan kecil antara angka panel (`83 reqs`, `2583ms`) dan ringkasan burst (`81 reqs`, `2637ms`) pada Broken Mode berasal dari 2 request `List` tambahan yang dipicu oleh re-render komponen React pada siklus mount/UI shell di luar fungsi `handleSimulateMultiUserBurst`.

---

## 3. Bedah Teknis: Mengapa Angkanya Bisa Seperti Itu?

### A. Mengapa Broken Mode Mencapai 81–83 Request, Sedangkan Optimized Tepat 40 Request?

Pada `handleSimulateMultiUserBurst(20)` di [QueryCacheLab.tsx](../../src/experiments/01-query-cache/QueryCacheLab.tsx#L423-L490), ke-20 user virtual menjalankan alur yang identik dengan alur PO di MKM:

1. **Open PO List** (`fetchQuery(["erp-items", listParams])`)
   - **Broken:** 20 reqs
   - **Optimized:** 20 reqs
2. **Open PO Detail** (`fetchQuery(["erp-item", itemId])`)
   - **Broken:** 20 reqs
   - **Optimized:** 20 reqs
3. **Back to PO List** (`fetchQuery(["erp-items", listParams])`)
   - **Broken (`staleTime: 0`):** Data List langsung dianggap basi (*stale*), sehingga memicu fetch ulang ke server (**+20 reqs**).
   - **Optimized (`staleTime: 30_000`):** Data List masih segar selama 30 detik, sehingga dilayani **100% dari memori cache** (**0 reqs**).
4. **Switch Tab & Parent UI Tick** (`refetchQueries` + `resetQueries` saat focus/render)
   - **Broken (`refetchOnWindowFocus: true` + `new QueryClient()` di render):** Menambah refetch/reset ke server (**+21 reqs** di burst + **2 reqs** di UI mount).
   - **Optimized (`refetchOnWindowFocus: false` + `useState`):** Tidak memicu refetch otomatis dan tidak menghapus cache (**0 reqs**).

**Kesimpulan Request:**
- **Broken Mode** melakukan **4,05–4,15 request per user** untuk skenario yang sama.
- **Optimized Mode** hanya melakukan **2,0 request per user** (batas minimum teoritis karena List dan Detail memang harus diambil minimal 1x di awal).

### B. Mengapa `Avg/Req` Melonjak dari 400 ms ke 2.287–2.637 ms?

Di server [items.ts](../../src/pages/api/items.ts), latency dasar untuk 1 user adalah **400 ms**. Namun saat 20 user menembak bersamaan:
1. **Browser Connection Pool Limit:** Browser membatasi koneksi paralel HTTP/1.1 ke satu origin (~6 koneksi). Request ke-7 s/d ke-81 harus antre di sisi client.
2. **Server Concurrency Queue Penalty:** Saat request paralel melebihi `CONCURRENCY_THRESHOLD = 2`, server mengalami antrean (`+120 ms` per request berlebih, maksimal `+2.400 ms`), mencerminkan kondisi nyata connection pool database/backend ERP saat jam sibuk.
3. **Efek Domino Broken Mode:** Karena Broken Mode mengirim **2x lebih banyak request**, antrean di client dan server bertahan 2x lebih lama:
   - Total kerja server di Broken Mode = **214,4 detik** CPU/I/O kumulatif.
   - Total kerja server di Optimized Mode = **91,5 detik** CPU/I/O kumulatif.
   - Akibatnya, seluruh user selesai dalam **6,0 detik** di Optimized Mode vs **12,1 detik** di Broken Mode.

---

## 4. Korelasi dengan Aplikasi Produksi MKM

Hasil lab ini selaras dengan temuan pada aplikasi MKM (`localhost:3000/order/purchase-order-stamping`):
1. **Konfigurasi MKM saat ini (`_app` produksi vs `renderHelper` testing):**
   - Di **`_app` (produksi)**:
     ```ts
     import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
     const queryClient = new QueryClient();
     ```
     Tanpa `defaultOptions` sama sekali, TanStack Query otomatis memakai default **`staleTime: 0`**, **`refetchOnWindowFocus: true`**, dan **`retry: 3`** (jika terjadi error/timeout saat server sibuk, client otomatis mengulang request hingga 3x lagi — memperparah *thundering herd*). Selain itu, `new QueryClient()` di *module scope* aman dari cache-wipe antar-render di client, tetapi berisiko jika suatu saat memakai SSR hydration antar-request di server.
   - Di **`renderHelper` (testing)**:
     ```ts
     export const createTestQueryClient = () =>
       new QueryClient({
         defaultOptions: {
           queries: { retry: false },
           mutations: { retry: false },
         },
       });
     ```
     (`retry: false` hanya dimatikan di helper test, bukan di `_app` produksi).
2. **Bukti Network Tab MKM (`PO -> Detail -> Back to PO`):**
   - Endpoint list `10?sitemap=stamping&startDat...` terpanggil berulang kali saat keluar-masuk halaman detail.
   - Endpoint master data `Supplier?Role=Administrator+In...` juga terpanggil 2 kali padahal daftar supplier jarang berubah dalam hitungan detik.
3. **Implikasi Bisnis:**
   Jika 20 admin/staff purchasing membuka menu PO Stamping di pagi hari atau saat *closing*, server backend MKM menerima **~2x lipat beban query database yang sebenarnya tidak perlu** (dan berpotensi lebih tinggi lagi jika request gagal/timeout memicu default `retry: 3`), memperlambat bukan hanya halaman PO tetapi juga modul lain yang berbagi database yang sama.

---

## 5. Rekomendasi Teknis & Langkah Implementasi

### Quick Win (Dampak Tinggi, Risiko Rendah)
Ubah inisialisasi `QueryClient` di **`_app` MKM** menggunakan `useState` (agar aman untuk SSR & stabil di client) dan set `defaultOptions`:

```ts
const [queryClient] = useState(
  () =>
    new QueryClient({
      defaultOptions: {
        queries: {
          staleTime: 30 * 1000, // 30 detik: navigasi PO -> Detail -> Back tidak refetch
          refetchOnWindowFocus: false, // pindah tab/Alt+Tab tidak membanjiri API
          retry: 1, // batasi retry agar tidak memperparah antrean saat server sibuk
        },
      },
    })
);
```

### Optimasi Lanjutan per Jenis Data
- **Data Master (`Supplier`, `Status`, `Destination`):** Gunakan `staleTime: 5 * 60 * 1000` (5 menit) karena jarang berubah.
- **Data Transaksi PO (`PO List`):** Gunakan `staleTime: 30 * 1000` + `keepPreviousData: true` untuk pagination/filter.
- **Setelah Mutasi (Submit / Approve / Update PO):** Tetap lakukan `queryClient.invalidateQueries(["po-list"])` pada `onSuccess` mutation agar data terbaru langsung tampil tanpa harus menunggu 30 detik.

---

## 6. Batasan Pengujian (Transparency Note)
- Simulasi 20 user berjalan di 1 browser client menggunakan 20 instance `QueryClient` paralel; pada 20 laptop/user terpisah, batas koneksi browser (~6 per origin) terjadi per user, namun **tekanan antrean di server (`81 reqs` vs `40 reqs` dan `214s` vs `91s` cumulative network time)** tetap identik karena semuanya bermuara ke satu server API & database yang sama.
