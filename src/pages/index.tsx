import Head from "next/head";
import Link from "next/link";

interface ExperimentItem {
  number: string;
  category: string;
  slug: string;
  href: string;
  title: string;
  symptom: string;
  metrics: string[];
}

const EXPERIMENTS: ExperimentItem[] = [
  {
    number: "Lab 01",
    category: "Network & Cache",
    slug: "exp/01-query-cache",
    href: "/exp/01-query-cache",
    title: "Query Cache Hilang Saat Navigasi",
    symptom:
      "Data 1.000 baris selalu fetch ulang dari nol tiap pindah halaman karena QueryClient dibuat ulang di render body.",
    metrics: ["Network Requests", "Cache Hit", "LCP / Loading"],
  },
  {
    number: "Lab 02",
    category: "Table Re-render",
    slug: "exp/02-table-rerender",
    href: "/exp/02-table-rerender",
    title: "Tabel 600 Baris Ikut Render Semua",
    symptom:
      "Klik filter atau pilih 1 baris PO Stamping memicu seluruh 600 baris tabel render ulang karena columns dan callback tidak stabil.",
    metrics: ["Row Render Count", "INP", "Scripting ms"],
  },
  {
    number: "Lab 03",
    category: "Bundle Splitting",
    slug: "exp/03-bundle-splitting",
    href: "/exp/03-bundle-splitting",
    title: "Halaman List Berat Karena Drawer/Modal",
    symptom:
      "Modal & Drawer detail ikut terbawa di bundle awal halaman list meski user belum tentu membukanya.",
    metrics: ["First Load JS", "Parse / Eval ms", "Chunk Lazy Load"],
  },
  {
    number: "Lab 04",
    category: "Form Performance",
    slug: "exp/04-form-rerender",
    href: "/exp/04-form-rerender",
    title: "Ketik 1 Field, Semua 32 Field Ikut Render",
    symptom:
      "Mengetik di satu input form menyebabkan seluruh form dan komponen lain ikut re-render setiap ketukan tombol.",
    metrics: ["Field Render Count", "INP Typing", "Scripting ms"],
  },
  {
    number: "Lab 05",
    category: "Polling Isolation",
    slug: "exp/05-polling-isolation",
    href: "/exp/05-polling-isolation",
    title: "Polling Notifikasi Mengganggu Halaman",
    symptom:
      "Polling notifikasi di HeaderMenu memicu re-render satu app shell tiap 3 detik dan menarik payload list penuh.",
    metrics: ["App Shell Renders", "Payload Size", "Background CPU"],
  },
  {
    number: "Lab 06",
    category: "Atomic State (Jotai)",
    slug: "exp/06-jotai-granularity",
    href: "/exp/06-jotai-granularity",
    title: "Centang 1 Baris, 200 Baris Ikut Render",
    symptom:
      "State checklist di parent + array .includes(id) membuat semua 200 baris dihitung ulang setiap kali 1 checkbox diklik.",
    metrics: ["Row Commits", "INP", "O(1) Lookup"],
  },
  {
    number: "Lab 07",
    category: "Global Store (Zustand)",
    slug: "exp/07-zustand-selector",
    href: "/exp/07-zustand-selector",
    title: "Ambil 1 Action, Ikut Render Saat Store Berubah",
    symptom:
      "Memanggil store tanpa selector membuat komponen seperti HeaderMenu & SessionTimeout ikut re-render setiap state global berubah.",
    metrics: ["Component Renders", "INP", "Selector Stability"],
  },
  {
    number: "Lab 08",
    category: "Data Fetching (Waterfall)",
    slug: "exp/08-query-waterfall",
    href: "/exp/08-query-waterfall",
    title: "Loading Halaman Lama Karena Query Berurutan",
    symptom:
      "4 API independen dirantai memakai enabled: !!prevData sehingga waktu tunggu menumpuk (~1.260ms) dibanding eksekusi paralel (~380ms).",
    metrics: ["Total Load Time", "Waterfall Timeline", "Parallelism"],
  },
];

export default function Home() {
  return (
    <>
      <Head>
        <title>FE Perf Research Lab — Empirical Benchmarks</title>
        <meta
          name="description"
          content="Web Performance & Bundle Optimization Lab (Next.js 14 Pages Router)"
        />
      </Head>

      <main className="min-h-screen bg-slate-50 text-slate-900 dark:bg-zinc-950 dark:text-zinc-100">
        <div className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6 sm:py-10">
          <header className="space-y-4 border-b border-slate-200 pb-6 dark:border-zinc-800 lab-prose">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-md border border-sky-500/30 bg-sky-500/10 px-2.5 py-0.5 text-xs font-semibold text-sky-800 dark:text-sky-300">
                Next.js 14 Pages Router
              </span>
              <span className="inline-flex items-center rounded-md border border-slate-300 bg-white px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
                8 Interactive Labs
              </span>
            </div>

            <div className="space-y-2">
              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                FE Perf Research Lab
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-zinc-400">
                Laboratorium eksperimen untuk melihat langsung penyebab aplikasi
                React/Next.js terasa lambat dan membandingkan perbaikannya secara
                empiris lewat Render Counter, INP, dan ukuran bundle.
              </p>
            </div>

            <div className="grid gap-2.5 pt-2 sm:grid-cols-3">
              <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs dark:border-zinc-800 dark:bg-zinc-900/70">
                <div className="font-semibold text-slate-900 dark:text-zinc-100">
                  1. Pilih Lab Kasus
                </div>
                <p className="mt-1 text-slate-600 dark:text-zinc-400">
                  Pilih masalah yang ingin diuji (tabel, form, cache, atau store).
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs dark:border-zinc-800 dark:bg-zinc-900/70">
                <div className="font-semibold text-slate-900 dark:text-zinc-100">
                  2. Bandingkan Broken vs Optimized
                </div>
                <p className="mt-1 text-slate-600 dark:text-zinc-400">
                  Jalankan aksi yang sama di kedua mode lalu amati Render Counter.
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs dark:border-zinc-800 dark:bg-zinc-900/70">
                <div className="font-semibold text-slate-900 dark:text-zinc-100">
                  3. Ukur di DevTools
                </div>
                <p className="mt-1 text-slate-600 dark:text-zinc-400">
                  Catat INP, Scripting ms, atau First Load JS di tab Performance.
                </p>
              </div>
            </div>
          </header>

          <section aria-labelledby="experiments-heading" className="space-y-4">
            <div className="flex items-center justify-between">
              <h2
                id="experiments-heading"
                className="text-base font-semibold tracking-tight text-slate-900 dark:text-zinc-100"
              >
                Daftar Eksperimen
              </h2>
              <span className="text-xs text-slate-500 dark:text-zinc-400">
                Klik kartu untuk membuka lab
              </span>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {EXPERIMENTS.map((exp) => (
                <Link
                  key={exp.slug}
                  href={exp.href}
                  className="group block rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-sky-400 hover:shadow-md active:scale-[0.99] dark:border-zinc-800 dark:bg-zinc-900/70 dark:hover:border-sky-500/60"
                >
                  <article className="flex h-full flex-col justify-between gap-4 lab-prose">
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center rounded-md bg-sky-600 px-2 py-0.5 text-[11px] font-bold text-white dark:bg-sky-500">
                            {exp.number}
                          </span>
                          <span className="text-xs font-medium text-slate-600 dark:text-zinc-400">
                            {exp.category}
                          </span>
                        </div>
                        <span
                          aria-hidden="true"
                          className="text-sm text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-sky-600 dark:text-zinc-500 dark:group-hover:text-sky-400"
                        >
                          →
                        </span>
                      </div>

                      <h3 className="text-base font-semibold text-slate-900 group-hover:text-sky-700 dark:text-zinc-100 dark:group-hover:text-sky-400">
                        {exp.title}
                      </h3>

                      <p className="text-xs leading-relaxed text-slate-600 dark:text-zinc-400">
                        {exp.symptom}
                      </p>
                    </div>

                    <footer className="flex flex-wrap gap-1.5 border-t border-slate-100 pt-3 dark:border-zinc-800">
                      {exp.metrics.map((metric) => (
                        <span
                          key={metric}
                          className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300"
                        >
                          {metric}
                        </span>
                      ))}
                    </footer>
                  </article>
                </Link>
              ))}
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
