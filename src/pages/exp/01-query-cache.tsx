import Head from "next/head";
import { LabShell } from "@/components/lab/LabShell";
import { QueryCacheLab } from "@/experiments/01-query-cache/QueryCacheLab";

export default function QueryCacheExperimentPage() {
  return (
    <>
      <Head>
        <title>Lab 1: TanStack Query Cache — FE Perf Research Lab</title>
      </Head>
      <LabShell
        labNumber="Lab 01"
        category="Network & Cache · TanStack Query"
        title="Query Cache Hilang Saat Navigasi"
        summary="Ketika QueryClient dibuat ulang di dalam render atau staleTime = 0, data 1.000 baris selalu di-fetch ulang dari server meski baru saja dibuka."
        currentPath="/exp/01-query-cache"
      >
        <QueryCacheLab />
      </LabShell>
    </>
  );
}
