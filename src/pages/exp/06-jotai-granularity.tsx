import Head from "next/head";
import { LabShell } from "@/components/lab/LabShell";
import { JotaiGranularityLab } from "@/experiments/06-jotai-granularity/JotaiGranularityLab";

export default function JotaiGranularityExperimentPage() {
  return (
    <>
      <Head>
        <title>Lab 6: Jotai Atom Granularity vs Lifting State — FE Perf Research Lab</title>
      </Head>
      <LabShell
        labNumber="Lab 06"
        category="Atomic State · Jotai"
        title="Centang 1 Baris, 200 Baris Ikut Render"
        summary="Menyimpan array checkbox di parent dengan .includes(id) membuat seluruh 200 baris tabel ikut dievaluasi ulang setiap 1 baris dicentang."
        currentPath="/exp/06-jotai-granularity"
      >
        <JotaiGranularityLab />
      </LabShell>
    </>
  );
}
