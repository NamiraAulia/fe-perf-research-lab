import dynamic from "next/dynamic";
import Head from "next/head";
import React, { useState } from "react";
import {
  PO_STAMPING_DATASET,
  type PoStampingRow,
} from "@/experiments/02-table-rerender/poStampingData";
import { PoStampingShell } from "@/experiments/03-bundle-splitting/PoStampingShell";

const HeavyDetailDrawer = dynamic(
  () =>
    import("@/experiments/03-bundle-splitting/HeavyDetailDrawer").then(
      (mod) => mod.HeavyDetailDrawer
    ),
  {
    ssr: false,
    loading: () => (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 text-xs text-white">
        Loading PO Detail Drawer chunk...
      </div>
    ),
  }
);

const HeavyExportModal = dynamic(
  () =>
    import("@/experiments/03-bundle-splitting/HeavyExportModal").then(
      (mod) => mod.HeavyExportModal
    ),
  {
    ssr: false,
    loading: () => (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 text-xs text-white">
        Loading Export Modal chunk...
      </div>
    ),
  }
);

export default function BundleSplittingOptimizedPage() {
  const [selectedPo, setSelectedPo] = useState<PoStampingRow | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [exportRows, setExportRows] = useState<PoStampingRow[]>(
    PO_STAMPING_DATASET
  );

  return (
    <>
      <Head>
        <title>exp/03 Optimized — next/dynamic | FE Perf Research Lab</title>
      </Head>
      <PoStampingShell
        mode="optimized"
        isDetailOpen={isDetailOpen}
        isExportOpen={isExportOpen}
        selectedPo={selectedPo}
        onOpenDetail={(po) => {
          setSelectedPo(po);
          setIsDetailOpen(true);
        }}
        onOpenExport={() => setIsExportOpen(true)}
        filteredRowsCallback={setExportRows}
      >
        {isDetailOpen && selectedPo && (
          <HeavyDetailDrawer
            open={isDetailOpen}
            po={selectedPo}
            onClose={() => setIsDetailOpen(false)}
          />
        )}
        {isExportOpen && (
          <HeavyExportModal
            open={isExportOpen}
            rows={exportRows}
            onClose={() => setIsExportOpen(false)}
          />
        )}
      </PoStampingShell>
    </>
  );
}
