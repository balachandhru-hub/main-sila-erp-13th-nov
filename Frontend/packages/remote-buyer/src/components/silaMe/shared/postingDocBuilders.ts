import { formatQty } from "../../../api/silaMe/silaInventoryApi";
import type {
  SilaAdjustmentDetail,
  SilaGoodsIssueDetail,
  SilaTransferDetail,
  SilaTransferEvent,
} from "../../../api/silaMe/silaMovementsApi";
import type { SilaStockCountDetail } from "../../../api/silaMe/silaStockCountApi";
import { formatDate, formatDateTime } from "../../cart/lineFormat";
import { formatValue, movementLabel, relationshipLabel } from "../movements/movementFormat";
import type { PostingDocument } from "./postingDocument";

const money = (value?: number | null, currency?: string | null): string => (value == null ? "-" : formatValue(value, currency));

const timeline = (events?: SilaTransferEvent[] | Array<{ action: string; comment?: string | null; actorName?: string | null; on: string }>): Array<[string, string]> =>
  (events ?? []).map((event) => [
    `${movementLabel(event.action)} - ${formatDateTime(event.on)}`,
    `${event.actorName ?? ""}${event.comment ? ` - ${event.comment}` : ""}`.trim() || "-",
  ]);

const sapBlock = (document?: string | null, status?: string | null, movementType?: string | null) =>
  document || status ? { document: document ?? null, status: status ? movementLabel(status) : null, movementType: movementType ?? null } : null;

/** Once SAP accepted the posting the printout carries the full detail (SAP block, history and signatures). */
export const transferDocument = (transfer: SilaTransferDetail): PostingDocument => {
  const received = ["RECEIVED", "DISCREPANCY"].includes(transfer.status);
  const posted = Boolean(transfer.sapMaterialDocument);
  const currency = transfer.currency;
  return {
    title: "Inter-Outlet Transfer",
    number: transfer.itoNumber,
    status: movementLabel(transfer.status),
    sap: sapBlock(transfer.sapMaterialDocument, posted ? "POSTED" : "Not posted to SAP yet", posted ? "311" : null),
    meta: [
      ["From", transfer.fromLocationName ?? "-"],
      ["To", transfer.toLocationName ?? "-"],
      ["Relationship", relationshipLabel(transfer.transferRelationship)],
      ["Mode", movementLabel(transfer.mode)],
      ["Requested by", transfer.requestedByName || transfer.requestedBy],
      ["Requested for (person)", transfer.requestedForName ?? "-"],
      ["Receiving person", transfer.receivingPersonName ?? "-"],
      ["Requested on", formatDateTime(transfer.requestedOn)],
      ["Required by", formatDate(transfer.requiredBy)],
      ["Reason", transfer.reason ?? "-"],
      ...(transfer.approvedOn ? ([["Approved on", formatDateTime(transfer.approvedOn)]] as Array<[string, string]>) : []),
      ...(transfer.dispatchedOn ? ([["Dispatched on", formatDateTime(transfer.dispatchedOn)]] as Array<[string, string]>) : []),
      ...(transfer.receivedOn ? ([["Received on", formatDateTime(transfer.receivedOn)]] as Array<[string, string]>) : []),
    ],
    columns: [
      { title: "Material", weight: 4 },
      { title: "Req", align: "right" },
      { title: "Appr", align: "right" },
      { title: "Disp", align: "right" },
      { title: "Recd", align: "right" },
      { title: "UOM" },
      { title: "Unit cost", align: "right", weight: 1.3 },
      { title: "Value", align: "right", weight: 1.4 },
    ],
    lines: transfer.items.map((item) => [
      `${item.materialCode} ${item.materialName}`,
      formatQty(item.requestedQty),
      formatQty(item.approvedQty),
      formatQty(item.dispatchedQty),
      received ? formatQty(item.receivedQty) : "-",
      item.uom,
      money(item.unitCost, currency),
      money(item.transferValue, currency),
    ]),
    totals: [
      ["Lines", String(transfer.items.length)],
      ["Total value", money(transfer.totalValue, currency)],
    ],
    notes: [
      ...(transfer.comment ? ([["Comment", transfer.comment]] as Array<[string, string]>) : []),
      ...(transfer.disputeReason ? ([["Dispute reason", transfer.disputeReason]] as Array<[string, string]>) : []),
    ],
    timeline: posted || received ? timeline(transfer.events) : undefined,
    signatures: posted || received ? ["Issued by (source)", "Received by (destination)", "Approved by"] : ["Requested by", "Approved by"],
  };
};

export const goodsIssueDocument = (issue: SilaGoodsIssueDetail): PostingDocument => {
  const posted = Boolean(issue.erpReference);
  return {
    title: "Goods Issue",
    number: issue.issueNumber,
    status: issue.erpStatus ? movementLabel(issue.erpStatus) : "Issued",
    sap: sapBlock(issue.erpReference, issue.erpStatus ?? "Not posted to SAP yet"),
    meta: [
      ["Store", issue.fromLocationName ?? "-"],
      ["Outlet", issue.toLocationName ?? "-"],
      ["Weekly bucket", issue.bucketCode ?? "-"],
      ["Issued by", issue.issuedByName || issue.issuedBy],
      ["Issued on", formatDateTime(issue.issuedOn)],
    ],
    columns: [{ title: "Material", weight: 5 }, { title: "Quantity", align: "right" }, { title: "UOM" }, { title: "Base qty", align: "right" }],
    lines: issue.items.map((item) => [`${item.materialCode} ${item.materialName}`, formatQty(item.quantity), item.uom, formatQty(item.baseQuantity)]),
    totals: [["Lines", String(issue.items.length)]],
    notes: issue.comment ? [["Comment", issue.comment]] : undefined,
    timeline: posted ? timeline(issue.events) : undefined,
    signatures: ["Issued by (store)", "Received by (outlet)"],
  };
};

export const adjustmentDocument = (adjustment: SilaAdjustmentDetail): PostingDocument => {
  const posted = Boolean(adjustment.erpReference);
  const total = adjustment.items.reduce((sum, item) => sum + Math.abs(item.baseQuantity) * (item.unitCost ?? 0), 0);
  return {
    title: movementLabel(adjustment.adjustmentType),
    number: adjustment.adjustmentNumber,
    status: adjustment.erpStatus ? movementLabel(adjustment.erpStatus) : "Posted",
    sap: sapBlock(adjustment.erpReference, adjustment.erpStatus ?? "Not posted to SAP yet"),
    meta: [
      ["Location", adjustment.locationName ?? "-"],
      ["Type", movementLabel(adjustment.adjustmentType)],
      ["Posted by", adjustment.postedByName || adjustment.postedBy],
      ["Posted on", formatDateTime(adjustment.postedOn)],
      ["Reason", adjustment.reason ?? "-"],
    ],
    columns: [
      { title: "Material", weight: 5 },
      { title: "Quantity", align: "right" },
      { title: "UOM" },
      { title: "Unit cost", align: "right", weight: 1.3 },
      { title: "Value", align: "right", weight: 1.3 },
    ],
    lines: adjustment.items.map((item) => [
      `${item.materialCode} ${item.materialName}`,
      formatQty(item.quantity),
      item.uom,
      money(item.unitCost),
      item.unitCost == null ? "-" : money(Math.abs(item.baseQuantity) * item.unitCost),
    ]),
    totals: [["Lines", String(adjustment.items.length)], ["Total value", money(total)]],
    timeline: posted ? timeline(adjustment.events) : undefined,
    signatures: ["Posted by", "Approved by (manager)"],
  };
};

export const stockCountDocument = (count: SilaStockCountDetail): PostingDocument => {
  const posted = Boolean(count.erpReference);
  const currency = count.currency;
  return {
    title: "Stock Count",
    number: count.countNumber,
    status: movementLabel(count.status),
    sap: sapBlock(count.erpReference, count.erpStatus ?? (posted ? "POSTED" : null)),
    meta: [
      ["Location", count.locationName ?? "-"],
      ["Property", count.propertyName ?? "-"],
      ["Count type", movementLabel(count.countType)],
      ["Business date", formatDate(count.businessDate)],
      ["Created by", count.createdByName || count.createdBy],
      ["Submitted by", count.submittedByName ?? "-"],
      ["Approved by", count.approvedByName ?? "-"],
      ["Items counted", `${count.countedItems} of ${count.totalItems}`],
    ],
    columns: [
      { title: "Material", weight: 4 },
      { title: "UOM" },
      { title: "System", align: "right" },
      { title: "Counted", align: "right" },
      { title: "Variance", align: "right" },
      { title: "Value", align: "right", weight: 1.3 },
      { title: "SAP doc", weight: 1.3 },
    ],
    lines: count.items.map((item) => [
      `${item.materialCode} ${item.materialName}`,
      item.baseUom,
      item.systemQty == null ? "-" : formatQty(item.systemQty),
      item.countedQty == null ? "-" : formatQty(item.countedQty),
      item.varianceQty == null ? "-" : formatQty(item.varianceQty),
      money(item.varianceValue, currency),
      item.sapMaterialDocument ?? "-",
    ]),
    totals: [
      ["Matched", String(count.matchedItems)],
      ["Shortages", String(count.shortageItems)],
      ["Surplus", String(count.surplusItems)],
      ["Shortage value", money(count.shortageValue, currency)],
    ],
    notes: count.notes ? [["Notes", count.notes]] : undefined,
    timeline: timeline(count.events),
    signatures: ["Counted by", "Store manager", "Cost controller"],
  };
};
