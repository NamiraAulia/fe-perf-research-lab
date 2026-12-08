import Head from "next/head";
import { LabShell } from "@/components/lab/LabShell";
import { ZustandSelectorLab } from "@/experiments/07-zustand-selector/ZustandSelectorLab";

export default function ZustandSelectorExperimentPage() {
  return (
    <>
      <Head>
        <title>
          Lab 7: Zustand Store Subscription &amp; Selector Granularity — FE Perf Lab
        </title>
      </Head>
      <LabShell
        labNumber="Lab 07"
        category="Global Store · Zustand"
        title="Ambil 1 Action, Ikut Render Saat Store Berubah"
        summary="Komponen yang hanya butuh satu fungsi (seperti logOut) ikut render ulang terus-menerus jika memanggil store tanpa selector saat ada state lain yang berubah."
        currentPath="/exp/07-zustand-selector"
      >
        <ZustandSelectorLab />
      </LabShell>
    </>
  );
}
