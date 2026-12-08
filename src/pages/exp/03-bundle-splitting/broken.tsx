import Head from "next/head";
import React, { useState } from "react";
import {
  PO_STAMPING_DATASET,
  type PoStampingRow,
} from "@/experiments/02-table-rerender/poStampingData";
import { PoStampingShell } from "@/experiments/03-bundle-splitting/PoStampingShell";
import { HeavyDetailDrawer } from "@/experiments/03-bundle-splitting/HeavyDetailDrawer";
import { HeavyExportModal } from "@/experiments/03-bundle-splitting/HeavyExportModal";

export default function BundleSplittingBrokenPage() {
  const [selectedPo, setSelectedPo] = useState<PoStampingRow | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [exportRows, setExportRows] = useState<PoStampingRow[]>(
    PO_STAMPING_DATASET
  );

  return (
    <>
      <Head>
        <title>exp/03 Broken — Static Imports | FE Perf Research Lab</title>
      </Head>
      <PoStampingShell
        mode="broken"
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
        {selectedPo && (
          <HeavyDetailDrawer
            open={isDetailOpen}
            po={selectedPo}
            onClose={() => setIsDetailOpen(false)}
          />
        )}
        <HeavyExportModal
          open={isExportOpen}
          rows={exportRows}
          onClose={() => setIsExportOpen(false)}
        />
      </PoStampingShell>
    </>
  );
}
