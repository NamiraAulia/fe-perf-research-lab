export type OrderStatus =
  | "pending"
  | "processing"
  | "shipped"
  | "delivered"
  | "cancelled";

export type PriorityLevel = "low" | "medium" | "high" | "critical";

export type ErpTransactionStatus =
  | "Draft"
  | "Pending Approval"
  | "Approved"
  | "In Transit"
  | "Completed"
  | "Cancelled";

export interface ErpTransaction {
  id: string;
  poNumber: string;
  vendor: string;
  category: "Raw Materials" | "Logistics" | "IT Infra" | "Packaging" | "Services";
  status: ErpTransactionStatus;
  amount: number;
  currency: "IDR" | "USD";
  date: string;
}

export interface EnterpriseOrder {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  company: string;
  region: "APAC" | "EMEA" | "NA" | "LATAM";
  category: "Cloud" | "Hardware" | "Security" | "Analytics" | "Support";
  status: OrderStatus;
  priority: PriorityLevel;
  amountUsd: number;
  itemsCount: number;
  assignedTo: string;
  createdAt: string;
  updatedAt: string;
  notes: string;
}

export interface EnterpriseFormField {
  name: string;
  label: string;
  section: "Identity" | "Billing" | "Compliance" | "Technical" | "SLA";
  type: "text" | "email" | "number" | "select";
  required: boolean;
  options?: string[];
}

const REGIONS: EnterpriseOrder["region"][] = ["APAC", "EMEA", "NA", "LATAM"];
const CATEGORIES: EnterpriseOrder["category"][] = [
  "Cloud",
  "Hardware",
  "Security",
  "Analytics",
  "Support",
];
const STATUSES: OrderStatus[] = [
  "pending",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
];
const PRIORITIES: PriorityLevel[] = ["low", "medium", "high", "critical"];
const COMPANIES = [
  "Nusantara Tech",
  "Garuda Systems",
  "Merdeka Cloud",
  "Cakrawala Data",
  "Bintang Logistics",
  "Samudra FinTech",
  "Khatulistiwa AI",
  "Pratama Security",
];
const OWNERS = [
  "Rina Wijaya",
  "Budi Santoso",
  "Sari Dewi",
  "Andi Pratama",
  "Dimas Kusuma",
  "Putri Lestari",
];

/**
 * Deterministic 600-row dataset (>= 500 rows requirement) to avoid SSR/CSR hydration mismatches
 * while exercising realistic table rendering, filtering, and cache workloads.
 */
export const MOCK_ORDERS: EnterpriseOrder[] = Array.from(
  { length: 600 },
  (_, index) => {
    const num = index + 1;
    const company = COMPANIES[index % COMPANIES.length];
    const owner = OWNERS[index % OWNERS.length];
    const region = REGIONS[index % REGIONS.length];
    const category = CATEGORIES[index % CATEGORIES.length];
    const status = STATUSES[index % STATUSES.length];
    const priority = PRIORITIES[index % PRIORITIES.length];
    const day = String((index % 28) + 1).padStart(2, "0");
    const month = String((index % 12) + 1).padStart(2, "0");

    return {
      id: `ord-${String(num).padStart(4, "0")}`,
      orderNumber: `INV-2026-${String(num).padStart(4, "0")}`,
      customerName: `${owner.split(" ")[0]} (${company})`,
      customerEmail: `ops-${num}@${company.toLowerCase().replace(/\s+/g, "")}.example.com`,
      company,
      region,
      category,
      status,
      priority,
      amountUsd: 1200 + ((index * 373) % 48500),
      itemsCount: 1 + (index % 25),
      assignedTo: owner,
      createdAt: `2026-${month}-${day}T08:30:00Z`,
      updatedAt: `2026-${month}-${day}T14:15:00Z`,
      notes: `Enterprise ${category} procurement batch #${num} for ${region} deployment.`,
    };
  }
);

/**
 * 32-field enterprise form definition (>= 30 fields requirement) for form state experiments.
 */
export const MOCK_ENTERPRISE_FORM_FIELDS: EnterpriseFormField[] = [
  { name: "orgName", label: "Organization Name", section: "Identity", type: "text", required: true },
  { name: "orgCode", label: "Organization Code", section: "Identity", type: "text", required: true },
  { name: "taxId", label: "Tax / NPWP ID", section: "Identity", type: "text", required: true },
  { name: "industry", label: "Industry Sector", section: "Identity", type: "select", required: true, options: ["FinTech", "SaaS", "Logistics", "Healthcare"] },
  { name: "country", label: "Country", section: "Identity", type: "text", required: true },
  { name: "city", label: "City", section: "Identity", type: "text", required: false },
  { name: "postalCode", label: "Postal Code", section: "Identity", type: "text", required: false },
  { name: "primaryContact", label: "Primary Contact", section: "Identity", type: "text", required: true },
  { name: "primaryEmail", label: "Primary Email", section: "Billing", type: "email", required: true },
  { name: "billingEmail", label: "Billing Email", section: "Billing", type: "email", required: true },
  { name: "currency", label: "Billing Currency", section: "Billing", type: "select", required: true, options: ["USD", "IDR", "SGD", "EUR"] },
  { name: "paymentTerms", label: "Payment Terms (Days)", section: "Billing", type: "number", required: true },
  { name: "creditLimit", label: "Credit Limit (USD)", section: "Billing", type: "number", required: false },
  { name: "costCenter", label: "Cost Center", section: "Billing", type: "text", required: false },
  { name: "poNumber", label: "PO Reference", section: "Billing", type: "text", required: false },
  { name: "invoicePrefix", label: "Invoice Prefix", section: "Billing", type: "text", required: false },
  { name: "iso27001", label: "ISO 27001 Status", section: "Compliance", type: "select", required: true, options: ["Verified", "Pending", "Exempt"] },
  { name: "soc2Type", label: "SOC2 Type", section: "Compliance", type: "select", required: false, options: ["Type I", "Type II", "None"] },
  { name: "gdprDpa", label: "GDPR DPA Signed", section: "Compliance", type: "select", required: true, options: ["Yes", "No"] },
  { name: "dataResidency", label: "Data Residency", section: "Compliance", type: "select", required: true, options: ["ap-southeast-1", "eu-central-1", "us-east-1"] },
  { name: "retentionDays", label: "Audit Retention (Days)", section: "Compliance", type: "number", required: true },
  { name: "securityOfficer", label: "Security Officer", section: "Compliance", type: "text", required: false },
  { name: "ssoProvider", label: "SSO Provider", section: "Technical", type: "select", required: true, options: ["Okta", "Azure AD", "Google Workspace", "Custom SAML"] },
  { name: "webhookUrl", label: "Webhook Endpoint", section: "Technical", type: "text", required: false },
  { name: "apiRateLimit", label: "API Rate Limit (rpm)", section: "Technical", type: "number", required: true },
  { name: "ipAllowlist", label: "IP Allowlist CIDR", section: "Technical", type: "text", required: false },
  { name: "sandboxDomain", label: "Sandbox Domain", section: "Technical", type: "text", required: false },
  { name: "slaTier", label: "SLA Tier", section: "SLA", type: "select", required: true, options: ["Standard 99.5%", "Business 99.9%", "Enterprise 99.99%"] },
  { name: "responseTimeMin", label: "P1 Response (Minutes)", section: "SLA", type: "number", required: true },
  { name: "escalationEmail", label: "Escalation Email", section: "SLA", type: "email", required: true },
  { name: "accountManager", label: "Account Manager", section: "SLA", type: "text", required: false },
  { name: "renewalNoticeDays", label: "Renewal Notice (Days)", section: "SLA", type: "number", required: false },
];

export const MOCK_ENTERPRISE_FORM_INITIAL_VALUES: Record<string, string | number> =
  Object.fromEntries(
    MOCK_ENTERPRISE_FORM_FIELDS.map((field, idx) => {
      if (field.type === "number") return [field.name, (idx + 1) * 15];
      if (field.type === "email") return [field.name, `${field.name}@nusantara.example.com`];
      if (field.type === "select" && field.options?.length) return [field.name, field.options[0]];
      return [field.name, `Sample ${field.label}`];
    })
  );


const ERP_VENDORS = [
  "PT Krakatau Steel Tbk",
  "PT Astra Otoparts Tbk",
  "PT Samudera Indonesia",
  "PT Telkom Infra",
  "PT Semen Nusantara",
  "PT Indofood Sukses",
  "PT Unilever Logistics",
  "PT Schneider Electric ID",
  "PT Bosch Rexroth",
  "PT Siemens Mobility",
];

const ERP_CATEGORIES: ErpTransaction["category"][] = [
  "Raw Materials",
  "Logistics",
  "IT Infra",
  "Packaging",
  "Services",
];

const ERP_STATUSES: ErpTransactionStatus[] = [
  "Draft",
  "Pending Approval",
  "Approved",
  "In Transit",
  "Completed",
  "Cancelled",
];

/**
 * Deterministic generator for 1,000 ERP/SCM transaction rows.
 * Safe for SSR/CSR hydration and heavy enough for TanStack Table v8 & Query v4 benchmarks.
 */
export function generateErpTransactions(count = 1000): ErpTransaction[] {
  return Array.from({ length: count }, (_, index) => {
    const seq = index + 1;
    const vendor = ERP_VENDORS[index % ERP_VENDORS.length];
    const category = ERP_CATEGORIES[index % ERP_CATEGORIES.length];
    const status = ERP_STATUSES[index % ERP_STATUSES.length];
    const month = String((index % 12) + 1).padStart(2, "0");
    const day = String((index % 28) + 1).padStart(2, "0");

    return {
      id: `erp-${String(seq).padStart(4, "0")}`,
      poNumber: `PO-2026-${String(seq).padStart(5, "0")}`,
      vendor,
      category,
      status,
      amount: 2_500_000 + ((index * 1_375_000) % 450_000_000),
      currency: "IDR",
      date: `2026-${month}-${day}`,
    };
  });
}

export const MOCK_ERP_TRANSACTIONS: ErpTransaction[] =
  generateErpTransactions(1000);
