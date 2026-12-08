import Head from "next/head";
import { LabShell } from "@/components/lab/LabShell";
import { TableRerenderLab } from "@/experiments/02-table-rerender/TableRerenderLab";

export default function TableRerenderExperimentPage() {
  return (
    <>
      <Head>
        <title>Lab 2: PO Table Re-render &amp; Memoization — FE Perf Research Lab</title>
      </Head>
      <LabShell
        labNumber="Lab 02"
        category="Table Re-render · @tanstack/react-table"
        title="Tabel 600 Baris Ikut Render Semua"
        summary="Membuat ulang array columns, data, atau callback di setiap render membuat semua 600 baris tabel ikut dirender ulang meski hanya 1 baris yang dipilih."
        currentPath="/exp/02-table-rerender"
      >
        <TableRerenderLab />
      </LabShell>
    </>
  );
}
