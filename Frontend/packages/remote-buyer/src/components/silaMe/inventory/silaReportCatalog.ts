import {
  SILA_LIVE_PAGE_SIZE,
  getInventoryTransactions,
  searchLiveInventory,
  type SilaLiveInventoryRow,
} from "../../../api/silaMe/silaInventoryApi";
import { getAdjustments, getGoodsIssues, getTransfers } from "../../../api/silaMe/silaMovementsApi";
import { getStockCounts } from "../../../api/silaMe/silaStockCountApi";
import { movementLabel, relationshipLabel } from "../movements/movementFormat";

export type ReportCell = string | number | null;
export type ReportRow = Record<string, ReportCell>;

export interface ReportColumn {
  key: string;
  label: string;
  numeric?: boolean;
}

export interface ReportParams {
  locationId: string;
  /** yyyy-mm-dd */
  from: string;
  to: string;
}

export type ReportDatasetKey = "stock" | "transactions" | "transfers" | "goods-issues" | "adjustments" | "stock-counts";

export interface ReportDataset {
  key: ReportDatasetKey;
  label: string;
  description: string;
  usesDates: boolean;
  columns: ReportColumn[];
  load: (params: ReportParams) => Promise<ReportRow[]>;
}

const MAX_STOCK_PAGES = 25;

const date = (value?: string | null): string => (value ? value.slice(0, 10) : "");

const inRange = (value: string | null | undefined, params: ReportParams): boolean => {
  const day = date(value);
  if (!day) return true;
  if (params.from && day < params.from) return false;
  if (params.to && day > params.to) return false;
  return true;
};

/** Pages through the live inventory until the list ends. */
export const loadStockRows = async (params: ReportParams, health?: string): Promise<SilaLiveInventoryRow[]> => {
  const all: SilaLiveInventoryRow[] = [];
  for (let page = 0; page < MAX_STOCK_PAGES; page += 1) {
    const rows = await searchLiveInventory("", params.locationId || null, page * SILA_LIVE_PAGE_SIZE, health ?? null, null, {
      allLocations: !params.locationId,
    });
    all.push(...rows);
    if (rows.length < SILA_LIVE_PAGE_SIZE) break;
  }
  return all;
};

const stockRow = (row: SilaLiveInventoryRow): ReportRow => ({
  materialCode: row.materialCode,
  description: row.description,
  group: row.materialGroupDescription || row.materialGroup || "",
  productClass: row.productClass ?? "",
  uom: row.baseUom,
  onHand: row.onHandQty,
  reserved: row.reservedQty ?? 0,
  available: row.availableQty ?? row.onHandQty,
  inTransit: row.inTransitQty,
  unitCost: row.unitCost ?? null,
  value: row.unitCost != null ? Math.round(row.onHandQty * row.unitCost * 100) / 100 : null,
  currency: row.currency ?? "",
  reorderPoint: row.reorderPoint ?? null,
  par: row.parLevel ?? null,
  status: row.stockStatus ? movementLabel(row.stockStatus) : "",
  lastMovement: date(row.lastMovementOn),
});

export const REPORT_DATASETS: ReportDataset[] = [
  {
    key: "stock",
    label: "Stock on hand",
    description: "Quantity, unit cost and value of every material at the location.",
    usesDates: false,
    columns: [
      { key: "materialCode", label: "Material" },
      { key: "description", label: "Description" },
      { key: "group", label: "Material group" },
      { key: "productClass", label: "Class" },
      { key: "uom", label: "UOM" },
      { key: "onHand", label: "On hand", numeric: true },
      { key: "reserved", label: "Reserved", numeric: true },
      { key: "available", label: "Available", numeric: true },
      { key: "inTransit", label: "In transit", numeric: true },
      { key: "unitCost", label: "Unit price", numeric: true },
      { key: "value", label: "Total price", numeric: true },
      { key: "currency", label: "Currency" },
      { key: "reorderPoint", label: "Reorder point", numeric: true },
      { key: "par", label: "Par level", numeric: true },
      { key: "status", label: "Status" },
      { key: "lastMovement", label: "Last movement" },
    ],
    load: async (params) => (await loadStockRows(params)).map(stockRow),
  },
  {
    key: "transactions",
    label: "Stock movements",
    description: "The inventory ledger: every receipt, issue, transfer, waste and count posting.",
    usesDates: true,
    columns: [
      { key: "date", label: "Business date" },
      { key: "number", label: "Transaction" },
      { key: "type", label: "Type" },
      { key: "direction", label: "In / Out" },
      { key: "location", label: "Location" },
      { key: "materialCode", label: "Material" },
      { key: "description", label: "Description" },
      { key: "quantity", label: "Quantity", numeric: true },
      { key: "uom", label: "UOM" },
      { key: "unitCost", label: "Unit cost", numeric: true },
      { key: "value", label: "Value", numeric: true },
      { key: "reference", label: "Reference" },
      { key: "reason", label: "Reason" },
    ],
    load: async (params) => {
      const rows: ReportRow[] = [];
      for (let page = 0; page < 20; page += 1) {
        const chunk = await getInventoryTransactions({ locationId: params.locationId || undefined, from: params.from, to: params.to, index: page * 200, limit: 200 });
        chunk.forEach((item) =>
          rows.push({
            date: date(item.businessDate),
            number: item.transactionNumber,
            type: movementLabel(item.transactionType),
            direction: item.direction,
            location: item.locationName ?? item.locationCode ?? "",
            materialCode: item.materialCode ?? "",
            description: item.materialDescription ?? "",
            quantity: item.quantity,
            uom: item.baseUom,
            unitCost: item.unitCost ?? null,
            value: item.value ?? null,
            reference: item.referenceNumber ?? "",
            reason: item.reason ?? "",
          }),
        );
        if (chunk.length < 200) break;
      }
      return rows;
    },
  },
  {
    key: "transfers",
    label: "Internal transfers",
    description: "ITOs with source, destination, status and value.",
    usesDates: true,
    columns: [
      { key: "ito", label: "ITO" },
      { key: "mode", label: "Mode" },
      { key: "status", label: "Status" },
      { key: "from", label: "From" },
      { key: "to", label: "To" },
      { key: "relationship", label: "Relationship" },
      { key: "requestedOn", label: "Requested on" },
      { key: "requiredBy", label: "Required by" },
      { key: "requestedBy", label: "Requested by" },
      { key: "lines", label: "Lines", numeric: true },
      { key: "value", label: "Value", numeric: true },
      { key: "currency", label: "Currency" },
    ],
    load: async (params) => {
      const rows: ReportRow[] = [];
      for (const tab of ["mine", "in-transit", "completed"] as const) {
        const seen = new Set<string>();
        for (let page = 0; page < 10; page += 1) {
          const chunk = await getTransfers(tab, { index: page * 50, limit: 50, fromDate: params.from, toDate: params.to });
          chunk.forEach((item) => {
            if (seen.has(item.id) || rows.some((row) => row.ito === item.itoNumber)) return;
            seen.add(item.id);
            if (params.locationId && item.fromLocationId !== params.locationId && item.toLocationId !== params.locationId) return;
            rows.push({
              ito: item.itoNumber,
              mode: movementLabel(item.mode),
              status: movementLabel(item.status),
              from: item.fromLocationName ?? "",
              to: item.toLocationName ?? "",
              relationship: relationshipLabel(item.transferRelationship),
              requestedOn: date(item.requestedOn),
              requiredBy: date(item.requiredBy),
              requestedBy: item.requestedByName || item.requestedBy,
              lines: item.lineCount,
              value: item.totalValue ?? null,
              currency: item.currency ?? "",
            });
          });
          if (chunk.length < 50) break;
        }
      }
      return rows.sort((a, b) => String(b.requestedOn).localeCompare(String(a.requestedOn)));
    },
  },
  {
    key: "goods-issues",
    label: "Goods issues",
    description: "Stock issued from stores to outlets.",
    usesDates: true,
    columns: [
      { key: "number", label: "Goods issue" },
      { key: "from", label: "Store" },
      { key: "to", label: "Outlet" },
      { key: "bucket", label: "Weekly bucket" },
      { key: "issuedBy", label: "Issued by" },
      { key: "issuedOn", label: "Issued on" },
      { key: "lines", label: "Lines", numeric: true },
    ],
    load: async (params) =>
      (await getGoodsIssues(params.locationId || undefined))
        .filter((item) => inRange(item.issuedOn, params))
        .map((item) => ({
          number: item.issueNumber,
          from: item.fromLocationName ?? "",
          to: item.toLocationName ?? "",
          bucket: item.bucketCode ?? "",
          issuedBy: item.issuedByName || item.issuedBy,
          issuedOn: date(item.issuedOn),
          lines: item.lineCount,
        })),
  },
  {
    key: "adjustments",
    label: "Waste & adjustments",
    description: "Waste, damage, breakage, spoilage and manual corrections.",
    usesDates: true,
    columns: [
      { key: "number", label: "Adjustment" },
      { key: "type", label: "Type" },
      { key: "location", label: "Location" },
      { key: "reason", label: "Reason" },
      { key: "postedBy", label: "Posted by" },
      { key: "postedOn", label: "Posted on" },
      { key: "lines", label: "Lines", numeric: true },
    ],
    load: async (params) =>
      (await getAdjustments({ locationId: params.locationId || undefined }))
        .filter((item) => inRange(item.postedOn, params))
        .map((item) => ({
          number: item.adjustmentNumber,
          type: movementLabel(item.adjustmentType),
          location: item.locationName ?? "",
          reason: item.reason ?? "",
          postedBy: item.postedByName || item.postedBy,
          postedOn: date(item.postedOn),
          lines: item.lineCount,
        })),
  },
  {
    key: "stock-counts",
    label: "Stock count variance",
    description: "Cycle and physical counts with matched, shortage and surplus lines.",
    usesDates: true,
    columns: [
      { key: "number", label: "Count" },
      { key: "location", label: "Location" },
      { key: "property", label: "Property" },
      { key: "type", label: "Type" },
      { key: "status", label: "Status" },
      { key: "businessDate", label: "Business date" },
      { key: "total", label: "Items", numeric: true },
      { key: "counted", label: "Counted", numeric: true },
      { key: "matched", label: "Matched", numeric: true },
      { key: "shortage", label: "Shortage", numeric: true },
      { key: "surplus", label: "Surplus", numeric: true },
    ],
    load: async (params) =>
      (await getStockCounts(undefined, params.locationId || undefined, 0, 500))
        .filter((item) => inRange(item.businessDate ?? item.dateCreated, params))
        .map((item) => ({
          number: item.countNumber,
          location: item.locationName ?? "",
          property: item.propertyName ?? "",
          type: movementLabel(item.countType),
          status: movementLabel(item.status),
          businessDate: date(item.businessDate ?? item.dateCreated),
          total: item.totalItems,
          counted: item.countedItems,
          matched: item.matchedItems ?? 0,
          shortage: item.shortageItems,
          surplus: item.surplusItems,
        })),
  },
];

export interface MandatoryReport {
  key: string;
  title: string;
  description: string;
  dataset: ReportDatasetKey;
  /** Column keys; the dataset's order is kept. Empty means all. */
  columns?: string[];
  stockHealth?: string;
  sortKey?: string;
}

/** The reports every inventory team expects: one click to run, then print or export. */
export const MANDATORY_REPORTS: MandatoryReport[] = [
  { key: "stock-on-hand", title: "Stock on hand", description: "Quantity, unit price and total price per material.", dataset: "stock", columns: ["materialCode", "description", "group", "uom", "onHand", "unitCost", "value", "currency", "status"] },
  { key: "stock-valuation", title: "Stock valuation", description: "Value of the stock at Item Master cost, by material group.", dataset: "stock", sortKey: "group", columns: ["group", "materialCode", "description", "onHand", "uom", "unitCost", "value", "currency"] },
  { key: "low-stock", title: "Low and out-of-stock", description: "Materials at or below the reorder point.", dataset: "stock", stockHealth: "LOW", columns: ["materialCode", "description", "group", "uom", "onHand", "reorderPoint", "par", "status"] },
  { key: "movements", title: "Stock movement ledger", description: "Every posting to the inventory ledger in the period.", dataset: "transactions" },
  { key: "transfers", title: "Internal transfers (ITO)", description: "Transfers between locations with status and value.", dataset: "transfers" },
  { key: "goods-issue", title: "Goods issue register", description: "Stock issued from stores to outlets.", dataset: "goods-issues" },
  { key: "waste", title: "Waste & damage register", description: "Waste, damage, breakage and spoilage postings.", dataset: "adjustments" },
  { key: "count-variance", title: "Stock count variance", description: "Counts with shortages and surpluses.", dataset: "stock-counts" },
];

export const datasetOf = (key: ReportDatasetKey): ReportDataset => REPORT_DATASETS.find((item) => item.key === key) ?? REPORT_DATASETS[0];

export const toCsv = (columns: ReportColumn[], rows: ReportRow[]): string => {
  const quote = (value: ReportCell): string => {
    const text = value == null ? "" : String(value);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return [columns.map((column) => quote(column.label)).join(","), ...rows.map((row) => columns.map((column) => quote(row[column.key] ?? null)).join(","))].join("\r\n");
};

/** Case-insensitive match of the text against every shown column. */
export const filterRows = (columns: ReportColumn[], rows: ReportRow[], text: string): ReportRow[] => {
  const needle = text.trim().toLowerCase();
  if (!needle) return rows;
  return rows.filter((row) => columns.some((column) => String(row[column.key] ?? "").toLowerCase().includes(needle)));
};
