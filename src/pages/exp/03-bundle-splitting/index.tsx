import Head from "next/head";
import { LabChecklist } from "@/components/lab/LabChecklist";
import {
  LabComparisonStrip,
  useLabComparison,
} from "@/components/lab/LabComparisonStrip";
import { LabDetailsAccordion } from "@/components/lab/LabDetailsAccordion";
import { LabShell } from "@/components/lab/LabShell";

export default function BundleSplittingIndexPage() {
  const { snapshots, clearSnapshots } = useLabComparison("exp-03");

  return (
    <>
      <Head>
        <title>Lab 3: Bundle Splitting &amp; next/dynamic — FE Perf Research Lab</title>
      </Head>
      <LabShell
        labNumber="Lab 03"
        category="Bundle Splitting · next/dynamic"
        title="Halaman List Berat Karena Drawer & Modal"
        summary="Meng-import komponen berat (Detail Drawer & Export Modal Ant Design) secara langsung membuat halaman awal harus mengunduh dan mem-parse JS-nya meski belum dibuka."
        currentPath="/exp/03-bundle-splitting"
      >
        <LabChecklist
          steps={[
            "Jalankan npm run build lalu bandingkan First Load JS route broken vs optimized.",
            "Buka route Broken lalu Optimized sambil memantau tab Network (JS) di DevTools.",
            "Di route Optimized, pastikan chunk modal/drawer baru terunduh saat tombol Detail PO atau Export diklik.",
          ]}
          targetNote="Route Optimized memiliki First Load JS awal lebih kecil dan hanya mengunduh chunk modal/drawer saat dibutuhkan."
        />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <article className="flex flex-col justify-between gap-4 rounded-xl border border-rose-300 bg-rose-50/60 p-5 dark:border-rose-500/40 dark:bg-rose-950/20 lab-prose">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 rounded-md bg-rose-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                  <span aria-hidden="true">⚠</span>
                  <span>Broken Mode · Static Import</span>
                </div>
                <span className="font-mono text-xs font-semibold tabular-nums text-rose-800 dark:text-rose-300">
                  First Load JS: 400 kB
                </span>
              </div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                Semua Komponen Berat Ikut di Bundle Awal
              </h2>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-zinc-300">
                Meng-import <code>HeavyDetailDrawer</code> dan{" "}
                <code>HeavyExportModal</code> secara statis. Drawer, Modal,
                Tabs, DatePicker, Table, Timeline, Statistic, dan Icons masuk ke{" "}
                <strong>First Load JS</strong> halaman awal.
              </p>
            </div>
            <div>
              <button
                type="button"
                onClick={() =>
                  window.location.assign("/exp/03-bundle-splitting/broken")
                }
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                <span>Buka Route Broken</span>
                <span aria-hidden="true">→</span>
              </button>
            </div>
          </article>

          <article className="flex flex-col justify-between gap-4 rounded-xl border border-emerald-300 bg-emerald-50/60 p-5 dark:border-emerald-500/40 dark:bg-emerald-950/20 lab-prose">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                  <span aria-hidden="true">✓</span>
                  <span>Optimized Mode · next/dynamic</span>
                </div>
                <span className="font-mono text-xs font-semibold tabular-nums text-emerald-800 dark:text-emerald-300">
                  First Load JS: 92.6 kB (-76.9%)
                </span>
              </div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                Lazy Load + Conditional Mount Saat Dibuka
              </h2>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-zinc-300">
                Memecah <code>HeavyDetailDrawer</code> dan{" "}
                <code>HeavyExportModal</code> dengan{" "}
                <code>next/dynamic(..., &#123; ssr: false &#125;)</code> dan hanya
                me-mount saat <code>isDetailOpen</code> /{" "}
                <code>isExportOpen</code> bernilai <code>true</code>.
              </p>
            </div>
            <div>
              <button
                type="button"
                onClick={() =>
                  window.location.assign("/exp/03-bundle-splitting/optimized")
                }
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <span>Buka Route Optimized</span>
                <span aria-hidden="true">→</span>
              </button>
            </div>
          </article>
        </div>

        <LabComparisonStrip
          mode="broken"
          snapshots={snapshots}
          onClear={clearSnapshots}
        />

        <LabDetailsAccordion title="Catatan Teknis: Kenapa Conditional Mount Penting Selain next/dynamic">
          <p>
            <code>next/dynamic</code> saja akan tetap men-trigger download chunk
            ketika komponen dirender di JSX walau prop modal{" "}
            <code>open=&#123;false&#125;</code>. Membungkusnya dengan{" "}
            <code>&#123;isOpen &amp;&amp; &lt;DynamicModal /&gt;&#125;</code>{" "}
            memastikan chunk JS benar-benar baru diunduh saat user menekan
            tombol.
          </p>
        </LabDetailsAccordion>
      </LabShell>
    </>
  );
}
