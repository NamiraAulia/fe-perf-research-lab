import Head from "next/head";
import { LabShell } from "@/components/lab/LabShell";
import { PollingIsolationLab } from "@/experiments/05-polling-isolation/PollingIsolationLab";

export default function PollingIsolationExperimentPage() {
  return (
    <>
      <Head>
        <title>Lab 5: Polling Isolation (HeaderMenu) — FE Perf Research Lab</title>
      </Head>
      <LabShell
        labNumber="Lab 05"
        category="Polling Isolation · HeaderMenu"
        title="Polling Notifikasi Mengganggu Seluruh App Shell"
        summary="Menaruh polling notifikasi (useInfiniteQuery) di komponen root HeaderMenu membuat seluruh menu navigasi ikut re-render setiap 3 detik."
        currentPath="/exp/05-polling-isolation"
      >
        <PollingIsolationLab />
      </LabShell>
    </>
  );
}
