import Head from "next/head";
import { LabShell } from "@/components/lab/LabShell";
import { FormRerenderLab } from "@/experiments/04-form-rerender/FormRerenderLab";

export default function FormRerenderExperimentPage() {
  return (
    <>
      <Head>
        <title>Lab 4: Form Re-render &amp; Subscription — FE Perf Research Lab</title>
      </Head>
      <LabShell
        labNumber="Lab 04"
        category="Form Performance · react-final-form"
        title="Ketik 1 Field, Semua Field Ikut Render"
        summary="Berlangganan ke seluruh state form di root <Form> membuat puluhan komponen Ant Design ikut re-render setiap satu ketukan tombol."
        currentPath="/exp/04-form-rerender"
      >
        <FormRerenderLab />
      </LabShell>
    </>
  );
}
