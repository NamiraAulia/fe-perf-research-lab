import React, { useMemo, useState } from "react";
import {
  Alert,
  Button,
  DatePicker,
  Descriptions,
  Drawer,
  InputNumber,
  Progress,
  Space,
  Statistic,
  Table,
  Tabs,
  Tag,
  Timeline,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  CalendarOutlined,
  CarOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  FileTextOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import type { PoStampingRow } from "@/experiments/02-table-rerender/poStampingData";
import { RenderCounter } from "@/components/RenderCounter";

interface MaterialLineItem {
  key: string;
  partNo: string;
  partName: string;
  potentialDelay: string;
  planningQty: number;
  actualQty: number;
  janForecast: number;
  febForecast: number;
  marForecast: number;
}

export interface HeavyDetailDrawerProps {
  open: boolean;
  po: PoStampingRow;
  onClose: () => void;
}

const PART_NAMES = [
  "BRACKET FRONT BUMPER",
  "PLATE, BOLT REINFORCEMENT",
  "CROSS MEMBER SUB-ASSY",
  "PANEL FLOOR SIDE RH",
  "REINF PILLAR INNER LH",
  "BRACKET MOUNTING ENGINE",
];

function buildLineItems(po: PoStampingRow): MaterialLineItem[] {
  const count = 8;
  return Array.from({ length: count }, (_, idx) => {
    const seed = po.id + idx * 13;
    const planningQty = 20 + ((seed * 7) % 120);
    const actualQty =
      po.status === "Delivered"
        ? planningQty
        : po.status === "Delay"
          ? Math.floor(planningQty * 0.35)
          : Math.floor(planningQty * 0.7);
    return {
      key: `${po.poNumber}-${idx}`,
      partNo: `MK${String(394000 + (seed % 999))}`,
      partName: PART_NAMES[idx % PART_NAMES.length],
      potentialDelay:
        po.status === "Delay" && idx % 2 === 0 ? "2 Days (Material)" : "-",
      planningQty,
      actualQty,
      janForecast: planningQty + 15,
      febForecast: planningQty + 25,
      marForecast: planningQty + 10,
    };
  });
}

export function HeavyDetailDrawer({
  open,
  po,
  onClose,
}: HeavyDetailDrawerProps) {
  const [plannedQtyOverride, setPlannedQtyOverride] = useState<number>(
    po.totalItems
  );
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const lineItems = useMemo(() => buildLineItems(po), [po]);

  const totalPlan = useMemo(
    () => lineItems.reduce((sum, item) => sum + item.planningQty, 0),
    [lineItems]
  );
  const totalActual = useMemo(
    () => lineItems.reduce((sum, item) => sum + item.actualQty, 0),
    [lineItems]
  );
  const completionPct =
    totalPlan > 0 ? Math.round((totalActual / totalPlan) * 100) : 0;

  const columns: ColumnsType<MaterialLineItem> = useMemo(
    () => [
      { title: "PART NO", dataIndex: "partNo", key: "partNo", width: 110 },
      { title: "PART NAME", dataIndex: "partName", key: "partName", width: 200 },
      {
        title: "POTENTIAL DELAY",
        dataIndex: "potentialDelay",
        key: "potentialDelay",
        width: 140,
        render: (val: string) =>
          val === "-" ? (
            <Tag color="default">On Track</Tag>
          ) : (
            <Tag color="red" icon={<WarningOutlined />}>
              {val}
            </Tag>
          ),
      },
      {
        title: "PLANNING QTY",
        dataIndex: "planningQty",
        key: "planningQty",
        align: "right",
      },
      {
        title: "ACTUAL QTY",
        dataIndex: "actualQty",
        key: "actualQty",
        align: "right",
      },
      {
        title: "JAN 2027",
        dataIndex: "janForecast",
        key: "janForecast",
        align: "right",
      },
      {
        title: "FEB 2027",
        dataIndex: "febForecast",
        key: "febForecast",
        align: "right",
      },
      {
        title: "MAR 2027",
        dataIndex: "marForecast",
        key: "marForecast",
        align: "right",
      },
    ],
    []
  );

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width={920}
      destroyOnClose
      title={
        <Space>
          <FileTextOutlined />
          <span>
            Detail Purchase Order #{po.poNumber} — {po.supplierName}
          </span>
          <RenderCounter label="HeavyDetailDrawer" />
        </Space>
      }
      extra={
        <Space>
          <Button onClick={onClose}>Close</Button>
          <Button
            type="primary"
            icon={<CheckCircleOutlined />}
            onClick={() =>
              setSavedNotice(
                `Delivery plan updated to ${plannedQtyOverride} items for PO #${po.poNumber}.`
              )
            }
          >
            Save Plan
          </Button>
        </Space>
      }
    >
      <Space direction="vertical" size="middle" style={{ width: "100%" }}>
        {savedNotice && (
          <Alert
            type="success"
            showIcon
            message={savedNotice}
            closable
            onClose={() => setSavedNotice(null)}
          />
        )}

        <Descriptions bordered size="small" column={2}>
          <Descriptions.Item label="PO Number">{po.poNumber}</Descriptions.Item>
          <Descriptions.Item label="Supplier">
            {po.supplierCode} — {po.supplierName}
          </Descriptions.Item>
          <Descriptions.Item label="Destination" span={2}>
            {po.destination}
          </Descriptions.Item>
          <Descriptions.Item label="Created / Modified">
            {po.createdDate} / {po.modifiedDate}
          </Descriptions.Item>
          <Descriptions.Item label="Status">
            <Tag
              color={
                po.status === "Delay"
                  ? "red"
                  : po.status === "Delivered"
                    ? "green"
                    : "blue"
              }
            >
              {po.status}
            </Tag>
          </Descriptions.Item>
        </Descriptions>

        <div className="grid grid-cols-3 gap-4 rounded-lg border border-neutral-200 p-3">
          <Statistic title="Total Planning Qty" value={totalPlan} />
          <Statistic title="Total Actual Qty" value={totalActual} />
          <div>
            <div className="text-xs text-neutral-500 mb-1">
              Fulfillment Progress
            </div>
            <Progress percent={completionPct} status="active" />
          </div>
        </div>

        <Tabs
          defaultActiveKey="materials"
          items={[
            {
              key: "materials",
              label: (
                <span>
                  <CarOutlined /> Regular Material &amp; Forecast
                </span>
              ),
              children: (
                <Table
                  size="small"
                  columns={columns}
                  dataSource={lineItems}
                  pagination={false}
                  scroll={{ x: 820 }}
                />
              ),
            },
            {
              key: "delivery-plan",
              label: (
                <span>
                  <CalendarOutlined /> Delivery Plan Change
                </span>
              ),
              children: (
                <Space direction="vertical" size="middle" style={{ width: "100%" }}>
                  <Alert
                    type="info"
                    showIcon
                    message="Simulasi komponen berat Ant Design DatePicker & InputNumber untuk Delivery Plan Change."
                  />
                  <Space wrap>
                    <div>
                      <div className="text-xs text-neutral-500 mb-1">
                        Target Delivery Date
                      </div>
                      <DatePicker />
                    </div>
                    <div>
                      <div className="text-xs text-neutral-500 mb-1">
                        Adjusted Total Items
                      </div>
                      <InputNumber
                        min={1}
                        max={5000}
                        value={plannedQtyOverride}
                        onChange={(v) => setPlannedQtyOverride(v ?? 1)}
                      />
                    </div>
                  </Space>
                </Space>
              ),
            },
            {
              key: "timeline",
              label: (
                <span>
                  <ClockCircleOutlined /> Audit Timeline
                </span>
              ),
              children: (
                <Timeline
                  items={[
                    {
                      color: "green",
                      children: `PO #${po.poNumber} released (${po.createdDate})`,
                    },
                    {
                      color: "blue",
                      children: `Supplier ${po.supplierName} confirmed schedule`,
                    },
                    {
                      color: po.status === "Delay" ? "red" : "green",
                      children: `Latest status: ${po.status} (${po.modifiedDate})`,
                    },
                  ]}
                />
              ),
            },
          ]}
        />
      </Space>
    </Drawer>
  );
}
