import type { NextApiRequest, NextApiResponse } from "next";
import {
  ErpTransaction,
  ErpTransactionStatus,
  generateErpTransactions,
} from "@/lib/mockData";

const SIMULATED_LATENCY_MS = 400;
const CONCURRENCY_THRESHOLD = 2;
const QUEUE_PENALTY_PER_REQ_MS = 120;
const MAX_QUEUE_PENALTY_MS = 2400;

let activeInFlight = 0;

const erpItemsStore: ErpTransaction[] = generateErpTransactions(1000);

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface ItemsApiResponse {
  items: ErpTransaction[];
  total: number;
  page: number;
  pageSize: number;
  latencyMs: number;
  serverTimestamp: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<ItemsApiResponse | ErpTransaction | { error: string }>
) {
  activeInFlight += 1;
  const queuePenalty = Math.min(
    MAX_QUEUE_PENALTY_MS,
    Math.max(0, activeInFlight - CONCURRENCY_THRESHOLD) * QUEUE_PENALTY_PER_REQ_MS
  );
  const effectiveLatencyMs = SIMULATED_LATENCY_MS + queuePenalty;

  try {
    await delay(effectiveLatencyMs);

    if (req.method === "GET") {
      const { id, page = "1", pageSize = "25", search = "", status = "all" } =
        req.query;

      if (typeof id === "string" && id.trim() !== "") {
        const found = erpItemsStore.find((item) => item.id === id);
        if (!found) {
          return res.status(404).json({ error: `Item ${id} not found` });
        }
        return res.status(200).json(found);
      }

      const parsedPage = Math.max(1, Number(page) || 1);
      const parsedPageSize = Math.min(1000, Math.max(1, Number(pageSize) || 25));
      const normalizedSearch = String(search).trim().toLowerCase();
      const normalizedStatus = String(status);

      const filtered = erpItemsStore.filter((item) => {
        const matchesStatus =
          normalizedStatus === "all" || item.status === normalizedStatus;
        if (!matchesStatus) return false;
        if (!normalizedSearch) return true;
        return (
          item.poNumber.toLowerCase().includes(normalizedSearch) ||
          item.vendor.toLowerCase().includes(normalizedSearch) ||
          item.category.toLowerCase().includes(normalizedSearch)
        );
      });

      const start = (parsedPage - 1) * parsedPageSize;
      const items = filtered.slice(start, start + parsedPageSize);

      return res.status(200).json({
        items,
        total: filtered.length,
        page: parsedPage,
        pageSize: parsedPageSize,
        latencyMs: effectiveLatencyMs,
        serverTimestamp: new Date().toISOString(),
      });
    }

    if (req.method === "PATCH") {
      const { id, status } = req.body as {
        id?: string;
        status?: ErpTransactionStatus;
      };

      if (!id || !status) {
        return res.status(400).json({ error: "Missing id or status" });
      }

      const index = erpItemsStore.findIndex((item) => item.id === id);
      if (index === -1) {
        return res.status(404).json({ error: `Item ${id} not found` });
      }

      const updated: ErpTransaction = {
        ...erpItemsStore[index],
        status,
      };
      erpItemsStore[index] = updated;
      return res.status(200).json(updated);
    }

    res.setHeader("Allow", ["GET", "PATCH"]);
    return res.status(405).json({ error: `Method ${req.method} Not Allowed` });
  } finally {
    activeInFlight = Math.max(0, activeInFlight - 1);
  }
}
