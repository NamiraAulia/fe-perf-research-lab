This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.


## Decision Matrix (Empirical Case Studies)

> **Ringkasan Eksekutif & Roadmap Adopsi `mkm-web`:** Lihat [EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md) untuk pemetaan prioritas Tier 1–3 beserta hasil benchmark otomatis terbaru.

| Experiment | Bottleneck / Anti-Pattern | Solusi Teknis | Trade-off Utama | Laporan |
| --- | --- | --- | --- | --- |
| `exp/01-query-cache` | `new QueryClient()` di render body + `staleTime: 0` | `useState(() => new QueryClient())`, `staleTime: 30s`, `keepPreviousData`, `setQueryData` | Risiko *stale data* selama jendela `staleTime` jika mutasi terjadi dari luar client | [exp-01-query-cache.md](case-studies/exp-01-query-cache.md) |
| `exp/02-table-rerender` | Inline `columns`, `filteredRows`, & handler tanpa memoization | `useMemo`, `useCallback`, & `React.memo` pada tabel dan row | Overhead shallow-compare `React.memo`; butuh referensi `rowData` stabil | [exp-02-table-rerender.md](case-studies/exp-02-table-rerender.md) |
| `exp/03-bundle-splitting` | Static import `antd` Drawer/Modal/Icons di entry halaman | `next/dynamic(..., { ssr: false })` + `{isOpen && <Modal />}` + `prefetch={false}` | Delay singkat *on-demand chunk fetch* saat tombol pertama kali diklik | [exp-03-bundle-splitting.md](case-studies/exp-03-bundle-splitting.md) |
| `exp/04-form-rerender` | `<Form>` tanpa `subscription` memicu re-render seluruh 32 field tiap keystroke | `<Form subscription={{ submitting: true }}>` + `React.memo` + `<Field subscription>` + `<FormSpy>` | Wajib memisahkan pembaca state global (`values`/`invalid`) ke `<FormSpy>` | [exp-04-form-rerender.md](case-studies/exp-04-form-rerender.md) |
| `exp/05-polling-isolation` | `useInfiniteQuery` (`refetchInterval: 3000`) di root `HeaderMenu` memicu re-render navigasi & refetch multi-page | Isolasi ke leaf `<NotificationBell />` + `useQuery` count ringan + lazy `useInfiniteQuery` saat popover dibuka | Wajib memindahkan polling latar belakang ke leaf component & memisahkan badge count dari infinite list | [exp-05-polling-isolation.md](case-studies/exp-05-polling-isolation.md) |
| `exp/06-jotai-granularity` | Top-level `useState` + `checkedList.includes(id)` ($O(n)$) memicu re-render seluruh container & 200 baris saat centang 1 checkbox | Jotai atomic state + derived per-row atom (`useMemo`) + `Set<string>` ($O(1)$) + `React.memo` row | Wajib memecah state container besar ke atom terpisah & menstabilkan derived atom per-row untuk tabel multi-select | [exp-06-jotai-granularity.md](case-studies/exp-06-jotai-granularity.md) |
| `exp/07-zustand-selector` | Whole-store `useAppStore()` & inline object selector tanpa `useShallow` memicu re-render komponen action-only & non-terkait | Atomic selector + `useShallow` + pemisahan `actions` statis | Perlu disiplin memakai selector/`useShallow` & menjaga referensi `actions` tidak tertimpa `set()` | [exp-07-zustand-selector.md](case-studies/exp-07-zustand-selector.md) |
| `exp/08-query-waterfall` | 4 query independen dirantai berurutan (`enabled: !!prev.data`) sehingga latensi menumpuk (~1.260ms) | Eksekusi paralel lewat `useQueries()` di `t = 0ms` (~380ms) | Tetap gunakan `enabled` hanya jika query berikutnya benar-benar butuh hasil payload sebelumnya | [exp-08-query-waterfall.md](case-studies/exp-08-query-waterfall.md) |
