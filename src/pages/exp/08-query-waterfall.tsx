import Head from "next/head";
import { LabShell } from "@/components/lab/LabShell";
import { QueryWaterfallLab } from "@/experiments/08-query-waterfall/QueryWaterfallLab";

export default function QueryWaterfallExperimentPage() {
  return (
    <>
      <Head>
        <title>Lab 8: Sequential Query Waterfall vs Parallel useQueries — FE Perf Research Lab</title>
      </Head>
      <LabShell
        labNumber="Lab 08"
        category="Data Fetching · TanStack Query"
        title="Loading Halaman Lama Karena Query Saling Menunggu"
        summary="Merangkai 4 API independen secara berurutan (enabled: !!prevData) membuat waktu tunggu menumpuk menjadi total jumlah semua request, bukan paralel."
        currentPath="/exp/08-query-waterfall"
      >
        <QueryWaterfallLab />
      </LabShell>
    </>
  );
}
