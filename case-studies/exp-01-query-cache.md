# Case Study: TanStack Query v4 Cache Wipe & StaleTime Optimization

- **Slug / Route:** `/exp/01-query-cache`
- **Tanggal:** 2026-12-02
- **Stack Terkait:** Next.js 14 (Pages Router), TypeScript, `@tanstack/react-query` v4.44.0, Tailwind CSS

## 1. Ringkasan 10 Detik
- **Masalah:** Instansiasi `new QueryClient()` di dalam render body menghapus seluruh cache setiap kali parent komponen re-render, dan `staleTime: 0` memaksa refetch `/api/items` (~405–420 ms) setiap kali navigasi `List -> Detail -> Back`.
- **Solusi:** Memindahkan inisialisasi ke `useState(() => new QueryClient(...))`, menyetel `staleTime: 30_000`, `refetchOnWindowFocus: false`, `keepPreviousData: true`, serta `setQueryData` saat mutasi.
- **Dampak Utama:** Menghilangkan cache wipe saat parent re-render tanpa menambah ukuran bundle (`First Load JS` tetap **95 kB**); setiap hit yang terhindar menghemat **~405–420 ms** network round-trip ke `/api/items`.

## 2. Akar Masalah (Root Cause)
1. **Unstable `QueryClient` Reference:** Memanggil `new QueryClient()` langsung di dalam body fungsi komponen (`Broken Mode`) menciptakan instance `QueryCache` baru yang kosong pada setiap parent render. React menganggap `client` pada `<QueryClientProvider client={...}>` berubah, sehingga seluruh subscription query melakukan fetch ulang dari nol.
2. **Default `staleTime: 0`:** Pada TanStack Query v4, data langsung dianggap *stale* segera setelah selesai di-fetch. Saat pengguna berpindah `List -> Detail -> Back`, komponen `TransactionListPanel` yang di-mount ulang otomatis memicu background refetch ke `/api/items`.

## 3. Bukti Empiris (`next build` & `next start`)

| Metrik | Broken Mode | Optimized Mode | Delta |
|---|---:|---:|---:|
| First Load JS (`/exp/01-query-cache`) | 95 kB | 95 kB | 0 kB (0%) |
| Page Size (`/exp/01-query-cache`) | 15 kB | 15 kB | 0 kB (0%) |
| First Load JS shared by all | 82 kB | 82 kB | 0 kB (0%) |
| SSR/Static HTML (`/exp/01-query-cache`) | 18.7 ms (6,657 B) | 18.7 ms (6,657 B) | 0 ms |
| Server Latency `GET /api/items?page=1&pageSize=25` | 420.0 ms (4,504 B) | 420.0 ms (4,504 B) | — |
| Server Latency `GET /api/items?id=erp-0001` | 405.4 ms (175 B) | 405.4 ms (175 B) | — |
| Client Render Count & `List -> Detail -> Back` HTTP Count | *Not Measured* | *Not Measured* | *Not Measured* |

> [!NOTE]
> **Alasan *Not Measured*:** Audit interaktif browser (`List -> Detail -> Back` dan klik `Trigger Parent UI Tick`) tidak dapat dijalankan otomatis karena Chrome DevTools remote debugging tidak aktif di environment lokal (`DevToolsActivePort` tidak ditemukan). Verifikasi interaktif dapat dilakukan langsung dengan membuka `http://localhost:3000/exp/01-query-cache` setelah menjalankan `npm run start`.

## 4. Perbandingan Kode (Broken vs Optimized)

**Broken Mode (cache wipe per parent render + `staleTime: 0`):**
```tsx
function createBrokenQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { staleTime: 0, refetchOnWindowFocus: true } },
  });
}

// Anti-pattern: dipanggil langsung di render body
const activeClient = createBrokenQueryClient();
```

**Optimized Mode (stable `QueryClient` + `staleTime: 30s` + `keepPreviousData`):**
```tsx
function createOptimizedQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { staleTime: 30 * 1000, refetchOnWindowFocus: false } },
  });
}

const [optimizedClient] = useState(() => createOptimizedQueryClient());

const { data } = useQuery({
  queryKey: ["erp-items", queryParams],
  queryFn: () => fetchItems(queryParams),
  keepPreviousData: true,
});
```

## 5. Trade-off & Decision Matrix
- **Gunakan jika:**
  - Aplikasi memiliki navigasi berulang (`List -> Detail -> Back`), pagination, atau filter tabel yang sering dikunjungi ulang dalam jendela waktu singkat (< 30 detik).
  - Parent shell sering mengalami re-render (notifikasi, timer, layout state).
- **Hindari jika:**
  - Data bersifat *real-time critical* (misal saldo transaksi per detik atau live orderbook) di mana risiko *stale data* selama `staleTime` tidak dapat ditoleransi tanpa WebSocket/SSE invalidation.
  - Halaman memakai SSR `Hydrate` multi-tenant tanpa isolasi `useState(() => new QueryClient())` per request (jangan gunakan module-level singleton di SSR).
