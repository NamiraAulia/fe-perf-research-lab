export type PoSectionKey = "header" | "specs" | "pricing" | "qc";

export interface PoLineItem {
  partNumber: string;
  partName: string;
  qty: string;
  unitPrice: string;
  priority: string;
}

export interface PoFormValues {
  // 1. Header & Supplier Info (8 fields)
  poNumber: string;
  poDate: string;
  supplierCode: string;
  supplierName: string;
  plantDestination: string;
  deliveryDate: string;
  currency: string;
  paymentTerms: string;

  // 2. Part & Stamping Specs (10 fields)
  partNumber: string;
  partName: string;
  materialGrade: string;
  thicknessMm: string;
  widthMm: string;
  lengthMm: string;
  dieCode: string;
  pressMachine: string;
  spmTarget: string;
  coilBatchNo: string;

  // 3. Quantity, Pricing & Tax (8 fields)
  orderQty: string;
  unitPrice: string;
  discountPct: string;
  taxRatePct: string;
  shippingCost: string;
  handlingFee: string;
  minLotSize: string;
  safetyStockQty: string;

  // 4. QC, Packaging & Remarks (6 fields)
  qcInspector: string;
  inspectionStandard: string;
  packagingType: string;
  palletCapacity: string;
  stampingPriority: string;
  internalRemarks: string;

  // 5. PO Line Items (100 rows x 4 editable fields = 400 fields)
  items: PoLineItem[];
}

export interface PoFieldConfig {
  name: keyof PoFormValues;
  label: string;
  section: PoSectionKey;
  type: "text" | "number" | "select";
  required?: boolean;
  options?: string[];
  placeholder?: string;
}

export const PO_SECTIONS: { key: PoSectionKey; title: string; subtitle: string }[] = [
  {
    key: "header",
    title: "1. Header & Supplier Info",
    subtitle: "Identitas dokumen PO & tujuan plant MKM (8 fields)",
  },
  {
    key: "specs",
    title: "2. Part & Stamping Specs",
    subtitle: "Spesifikasi material coil, die, dan mesin press (10 fields)",
  },
  {
    key: "pricing",
    title: "3. Quantity, Pricing & Tax",
    subtitle: "Kalkulasi kuantitas, harga satuan, diskon, & PPN (8 fields)",
  },
  {
    key: "qc",
    title: "4. QC, Packaging & Remarks",
    subtitle: "Standar inspeksi, pallet, prioritas, & catatan internal (6 fields)",
  },
];

export const PO_FORM_FIELDS: PoFieldConfig[] = [
  // Header & Supplier (8)
  { name: "poNumber", label: "PO Number", section: "header", type: "text", required: true },
  { name: "poDate", label: "PO Date", section: "header", type: "text", required: true },
  { name: "supplierCode", label: "Supplier Code", section: "header", type: "text", required: true },
  { name: "supplierName", label: "Supplier Name", section: "header", type: "text", required: true },
  {
    name: "plantDestination",
    label: "Plant Destination",
    section: "header",
    type: "select",
    options: ["MKM1 - Cikarang", "MKM2 - Karawang", "MKM3 - Bekasi"],
  },
  { name: "deliveryDate", label: "Delivery Date", section: "header", type: "text" },
  {
    name: "currency",
    label: "Currency",
    section: "header",
    type: "select",
    options: ["IDR", "USD", "JPY"],
  },
  {
    name: "paymentTerms",
    label: "Payment Terms",
    section: "header",
    type: "select",
    options: ["NET 30", "NET 45", "NET 60"],
  },

  // Part & Stamping Specs (10)
  { name: "partNumber", label: "Part Number", section: "specs", type: "text", required: true },
  { name: "partName", label: "Part Name", section: "specs", type: "text", required: true },
  { name: "materialGrade", label: "Material Grade", section: "specs", type: "text" },
  { name: "thicknessMm", label: "Thickness (mm)", section: "specs", type: "number" },
  { name: "widthMm", label: "Width (mm)", section: "specs", type: "number" },
  { name: "lengthMm", label: "Length (mm)", section: "specs", type: "number" },
  { name: "dieCode", label: "Die Code", section: "specs", type: "text" },
  {
    name: "pressMachine",
    label: "Press Machine",
    section: "specs",
    type: "select",
    options: ["PRESS-200T-A", "PRESS-400T-B", "PRESS-600T-C", "TANDEM-800T"],
  },
  { name: "spmTarget", label: "SPM Target", section: "specs", type: "number" },
  { name: "coilBatchNo", label: "Coil Batch No", section: "specs", type: "text" },

  // Quantity, Pricing & Tax (8)
  { name: "orderQty", label: "Order Qty (pcs)", section: "pricing", type: "number", required: true },
  { name: "unitPrice", label: "Unit Price", section: "pricing", type: "number", required: true },
  { name: "discountPct", label: "Discount (%)", section: "pricing", type: "number" },
  { name: "taxRatePct", label: "PPN / Tax (%)", section: "pricing", type: "number" },
  { name: "shippingCost", label: "Shipping Cost", section: "pricing", type: "number" },
  { name: "handlingFee", label: "Handling Fee", section: "pricing", type: "number" },
  { name: "minLotSize", label: "Min Lot Size", section: "pricing", type: "number" },
  { name: "safetyStockQty", label: "Safety Stock Qty", section: "pricing", type: "number" },

  // QC, Packaging & Remarks (6)
  { name: "qcInspector", label: "QC Inspector", section: "qc", type: "text", required: true },
  {
    name: "inspectionStandard",
    label: "Inspection Standard",
    section: "qc",
    type: "select",
    options: ["AQL 0.65", "AQL 1.0", "100% Visual + CMM"],
  },
  {
    name: "packagingType",
    label: "Packaging Type",
    section: "qc",
    type: "select",
    options: ["Steel Pallet", "Returnable Rack", "Wooden Crate"],
  },
  { name: "palletCapacity", label: "Pallet Capacity (pcs)", section: "qc", type: "number" },
  {
    name: "stampingPriority",
    label: "Stamping Priority",
    section: "qc",
    type: "select",
    options: ["NORMAL", "URGENT", "LINE-STOP"],
  },
  {
    name: "internalRemarks",
    label: "Internal Remarks",
    section: "qc",
    type: "text",
    placeholder: "Catatan stamping / delivery...",
  },
];

export const INITIAL_PO_FORM_VALUES: PoFormValues = {
  poNumber: "37000012666",
  poDate: "2026-12-03",
  supplierCode: "100024",
  supplierName: "MEKAR ARMADA JAYA",
  plantDestination: "MKM1 - Cikarang",
  deliveryDate: "2026-12-10",
  currency: "IDR",
  paymentTerms: "NET 30",

  partNumber: "MKM-PN-88410-FR",
  partName: "REINFORCE BRACKET FRONT RH",
  materialGrade: "SPFC 590",
  thicknessMm: "1.6",
  widthMm: "420",
  lengthMm: "680",
  dieCode: "DIE-88410-OP20",
  pressMachine: "PRESS-400T-B",
  spmTarget: "24",
  coilBatchNo: "COIL-2612-09A",

  orderQty: "1500",
  unitPrice: "42500",
  discountPct: "2.5",
  taxRatePct: "11",
  shippingCost: "850000",
  handlingFee: "150000",
  minLotSize: "500",
  safetyStockQty: "300",

  qcInspector: "Budi Santoso",
  inspectionStandard: "AQL 0.65",
  packagingType: "Returnable Rack",
  palletCapacity: "120",
  stampingPriority: "NORMAL",
  internalRemarks: "Pastikan burr edge < 0.1mm sebelum kirim ke MKM1",

  items: Array.from({ length: 100 }, (_, idx) => {
    const num = idx + 1;
    return {
      partNumber: `MKM-PN-${88410 + idx}`,
      partName: `STAMPING PART #${String(num).padStart(3, "0")} BRACKET`,
      qty: String(100 + (idx % 5) * 50),
      unitPrice: String(25000 + (idx % 4) * 5000),
      priority: idx % 7 === 0 ? "URGENT" : "NORMAL",
    };
  }),
};

export const PO_LINE_ITEM_COUNT = 100;
export const TOTAL_PO_FIELD_COUNT = PO_FORM_FIELDS.length + PO_LINE_ITEM_COUNT * 4;

export function validatePoForm(
  values: PoFormValues
): Partial<Record<keyof PoFormValues, string>> {
  const errors: Partial<Record<keyof PoFormValues, string>> = {};

  if (!values.poNumber?.trim()) errors.poNumber = "PO Number wajib diisi";
  if (!values.poDate?.trim()) errors.poDate = "PO Date wajib diisi";
  if (!values.supplierCode?.trim()) errors.supplierCode = "Supplier Code wajib diisi";
  if (!values.supplierName?.trim()) errors.supplierName = "Supplier Name wajib diisi";
  if (!values.partNumber?.trim()) errors.partNumber = "Part Number wajib diisi";
  if (!values.partName?.trim()) errors.partName = "Part Name wajib diisi";
  if (!values.qcInspector?.trim()) errors.qcInspector = "QC Inspector wajib diisi";

  const orderQty = Number(values.orderQty);
  if (!Number.isFinite(orderQty) || orderQty <= 0) {
    errors.orderQty = "Order Qty harus > 0";
  }

  const unitPrice = Number(values.unitPrice);
  if (!Number.isFinite(unitPrice) || unitPrice < 0) {
    errors.unitPrice = "Unit Price tidak boleh negatif";
  }

  const discountPct = Number(values.discountPct);
  if (!Number.isFinite(discountPct) || discountPct < 0 || discountPct > 100) {
    errors.discountPct = "Discount harus 0–100%";
  }

  return errors;
}

export interface PoSummary {
  grossAmount: number;
  discountAmount: number;
  taxAmount: number;
  grandTotal: number;
}

export function calculatePoSummary(values: PoFormValues): PoSummary {
  const qty = Math.max(0, Number(values.orderQty) || 0);
  const price = Math.max(0, Number(values.unitPrice) || 0);
  const discountPct = Math.min(100, Math.max(0, Number(values.discountPct) || 0));
  const taxPct = Math.max(0, Number(values.taxRatePct) || 0);
  const shipping = Math.max(0, Number(values.shippingCost) || 0);
  const handling = Math.max(0, Number(values.handlingFee) || 0);

  const grossAmount = qty * price;
  const discountAmount = grossAmount * (discountPct / 100);
  const netAfterDiscount = grossAmount - discountAmount;
  const taxAmount = netAfterDiscount * (taxPct / 100);
  const grandTotal = netAfterDiscount + taxAmount + shipping + handling;

  return {
    grossAmount,
    discountAmount,
    taxAmount,
    grandTotal,
  };
}
