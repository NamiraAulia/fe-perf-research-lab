import React, { useMemo, useState } from "react";
import {
  Alert,
  Button,
  Checkbox,
  DatePicker,
  Modal,
  Progress,
  Radio,
  Space,
  Statistic,
  Table,
  Tabs,
  Tag,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  CheckSquareOutlined,
  DownloadOutlined,
  FileExcelOutlined,
  FilePdfOutlined,
  PrinterOutlined,
} from "@ant-design/icons";
import type { PoStampingRow } from "@/experiments/02-table-rerender/poStampingData";
import { RenderCounter } from "@/components/RenderCounter";

export interface HeavyExportModalProps {
  open: boolean;
  rows: PoStampingRow[];
  onClose: () => void;
}

const ALL_EXPORT_COLUMNS = [
  "PO Number",
  "Supplier Code",
  "Supplier Name",
  "Destination",
  "Created Date",
  "Modified Date",
  "Status",
  "Total Items",
];

export function HeavyExportModal({
  open,
  rows,
  onClose,
}: HeavyExportModalProps) {
  const [format, setFormat] = useState<"xlsx" | "pdf" | "csv">("xlsx");
  const [selectedColumns, setSelectedColumns] = useState<string[]>(
    ALL_EXPORT_COLUMNS
  );
  const [exportMessage, setExportMessage] = useState<string | null>(null);

  const previewRows = useMemo(() => rows.slice(0, 10), [rows]);

  const delayCount = useMemo(
    () => rows.filter((r) => r.status === "Delay").length,
    [rows]
  );

  const columns: ColumnsType<PoStampingRow> = useMemo(
    () => [
      { title: "PO Number", dataIndex: "poNumber", key: "poNumber", width: 130 },
      {
        title: "Supplier",
        dataIndex: "supplierName",
        key: "supplierName",
        width: 190,
      },
      { title: "Created", dataIndex: "createdDate", key: "createdDate" },
      {
        title: "Status",
        dataIndex: "status",
        key: "status",
        render: (status: PoStampingRow["status"]) => (
          <Tag color={status === "Delay" ? "red" : "blue"}>{status}</Tag>
        ),
      },
      {
        title: "Items",
        dataIndex: "totalItems",
        key: "totalItems",
        align: "right",
      },
    ],
    []
  );

  const handleTriggerExport = () => {
    setExportMessage(
      `Prepared ${rows.length} rows (${selectedColumns.length} columns) as .${format.toUpperCase()} package.`
    );
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      width={860}
      destroyOnClose
      title={
        <Space>
          <FileExcelOutlined />
          <span>Export List PO MKM &amp; KTB Preview</span>
          <RenderCounter label="HeavyExportModal" />
        </Space>
      }
      footer={[
        <Button key="close" onClick={onClose}>
          Cancel
        </Button>,
        <Button
          key="print"
          icon={<PrinterOutlined />}
          onClick={handleTriggerExport}
        >
          Print Preview
        </Button>,
        <Button
          key="export"
          type="primary"
          icon={<DownloadOutlined />}
          onClick={handleTriggerExport}
        >
          Generate .{format.toUpperCase()}
        </Button>,
      ]}
    >
      <Space direction="vertical" size="middle" style={{ width: "100%" }}>
        {exportMessage && (
          <Alert
            type="success"
            showIcon
            message={exportMessage}
            closable
            onClose={() => setExportMessage(null)}
          />
        )}

        <div className="grid grid-cols-3 gap-4 rounded-lg border border-neutral-200 p-3">
          <Statistic title="Filtered PO Rows" value={rows.length} />
          <Statistic title="Delayed POs" value={delayCount} />
          <div>
            <div className="text-xs text-neutral-500 mb-1">
              Selected Columns ({selectedColumns.length}/{ALL_EXPORT_COLUMNS.length})
            </div>
            <Progress
              percent={Math.round(
                (selectedColumns.length / ALL_EXPORT_COLUMNS.length) * 100
              )}
              size="small"
            />
          </div>
        </div>

        <Tabs
          defaultActiveKey="config"
          items={[
            {
              key: "config",
              label: (
                <span>
                  <CheckSquareOutlined /> Format &amp; Columns
                </span>
              ),
              children: (
                <Space direction="vertical" size="middle" style={{ width: "100%" }}>
                  <div>
                    <div className="text-xs font-medium text-neutral-600 mb-1.5">
                      Output Format
                    </div>
                    <Radio.Group
                      value={format}
                      onChange={(e) => setFormat(e.target.value)}
                    >
                      <Radio.Button value="xlsx">
                        <FileExcelOutlined /> Excel (.xlsx)
                      </Radio.Button>
                      <Radio.Button value="pdf">
                        <FilePdfOutlined /> PDF (.pdf)
                      </Radio.Button>
                      <Radio.Button value="csv">CSV (.csv)</Radio.Button>
                    </Radio.Group>
                  </div>

                  <div>
                    <div className="text-xs font-medium text-neutral-600 mb-1.5">
                      Cut-off Period
                    </div>
                    <DatePicker.RangePicker />
                  </div>

                  <div>
                    <div className="text-xs font-medium text-neutral-600 mb-1.5">
                      Include Columns
                    </div>
                    <Checkbox.Group
                      options={ALL_EXPORT_COLUMNS}
                      value={selectedColumns}
                      onChange={(vals) => setSelectedColumns(vals as string[])}
                    />
                  </div>
                </Space>
              ),
            },
            {
              key: "preview",
              label: "Preview (Top 10 Rows)",
              children: (
                <Table
                  size="small"
                  rowKey="id"
                  columns={columns}
                  dataSource={previewRows}
                  pagination={false}
                />
              ),
            },
          ]}
        />
      </Space>
    </Modal>
  );
}
