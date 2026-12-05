/** Chef-facing labels — keep backend enum values unchanged. */

export function displayDraftStatus(status: string | null | undefined): string {
  const key = (status || "").toUpperCase();
  if (!key || key === "GENERATED" || key === "DRAFT") return "Draft";
  if (key === "CHEF_REVIEW") return "Chef review";
  if (key === "READY_FOR_MATERIAL_MAPPING") return "Ready to map";
  if (key === "VALIDATION_WARNINGS" || key === "VALIDATION_REQUIRED") return "Review needed";
  if (key === "VALIDATION_FAILED") return "Action needed";
  if (key === "SUBMITTED" || key === "PENDING_APPROVAL") return "Pending approval";
  if (key === "APPROVED") return "Approved";
  if (key === "REJECTED") return "Rejected";
  if (key === "ACTIVE") return "Active";
  if (/^[A-Z0-9_]+$/.test(key)) {
    return key
      .toLowerCase()
      .split("_")
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ");
  }
  return status || "Draft";
}

export function displayValidationStatus(status: string | null | undefined): string {
  const key = (status || "").toUpperCase();
  if (!key || key === "VALID" || key === "OK") return "Ready";
  if (key === "VALID_WITH_CHEF_REVIEW" || key === "CHEF_REVIEW") return "Chef review";
  if (key === "VALIDATION_WARNINGS" || key === "WARNINGS") return "Review needed";
  if (key === "VALIDATION_FAILED" || key === "FAILED" || key === "INVALID") return "Action needed";
  if (key === "READY_FOR_MATERIAL_MAPPING") return "Ready to map";
  // Never dump raw enum tokens into the chrome.
  if (/^[A-Z0-9_]+$/.test(key)) {
    return key
      .toLowerCase()
      .split("_")
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ");
  }
  return status || "Ready";
}

export function displayProvenance(value: string | null | undefined): string {
  const key = (value || "").toUpperCase();
  if (key === "AI_GENERATED" || key === "AI_SUGGESTED") return "AI Suggested";
  if (key === "CHEF_EDITED" || key === "MANUAL") return "Chef Edited";
  if (key === "IMPORTED") return "Imported";
  return value || "—";
}

export function displayScalingMethod(value: string | null | undefined): string {
  const key = (value || "").toUpperCase();
  if (key === "LINEAR") return "Proportional Scaling";
  if (key === "FIXED") return "Fixed Quantity";
  if (key === "STEP") return "Step Scaling";
  return value || "—";
}

export function displayQuantityBasis(value: string | null | undefined): string {
  const key = (value || "").toUpperCase();
  if (key === "EDIBLE") return "Edible Quantity";
  if (key === "RAW") return "Raw Quantity";
  return value || "—";
}

export type MappingUiStatus =
  | "matched"
  | "suggested"
  | "review"
  | "missing"
  | "location"
  | "stock";

export type MappingUiBreakdown = {
  status: MappingUiStatus;
  label: string;
  mappingLabel: string;
  inventoryLabel: string;
  costingLabel: string;
};

export function resolveMappingUi(args: {
  materialCode?: string | null;
  materialDescription?: string | null;
  mappingStatus?: string | null;
  missingClassification?: string | null;
  stockStatus?: string | null;
  indicativeShortage?: number | null;
  availableStock?: number | null;
  priceStatus?: string | null;
  unitPrice?: number | null;
  uomCompatible?: boolean;
  candidatesCount?: number;
  plantEligible?: boolean;
}): MappingUiBreakdown {
  const mappingStatus = (args.mappingStatus || "").toUpperCase();
  const stockStatus = (args.stockStatus || "").toUpperCase();
  const priceStatus = (args.priceStatus || "").toUpperCase();
  const missing = (args.missingClassification || "").toUpperCase();
  const hasMaterial = Boolean(args.materialCode);
  const candidates = args.candidatesCount ?? 0;

  let inventoryLabel = "Stock Unknown";
  if (stockStatus === "AVAILABLE" || (args.availableStock != null && args.availableStock > 0 && stockStatus !== "SHORTAGE" && stockStatus !== "LOW")) {
    inventoryLabel = "Available";
  } else if (stockStatus === "LOW" || (args.indicativeShortage != null && args.indicativeShortage > 0 && stockStatus !== "SHORTAGE")) {
    inventoryLabel = "Low Stock";
  } else if (stockStatus === "SHORTAGE" || stockStatus === "OUT_OF_STOCK" || args.availableStock === 0) {
    inventoryLabel = "Out of Stock";
  } else if (stockStatus === "INCOMING") {
    inventoryLabel = "Incoming Stock";
  }

  let costingLabel = "Cost Incomplete";
  if (args.uomCompatible === false) costingLabel = "Conversion Required";
  else if (priceStatus === "MISSING" || (hasMaterial && args.unitPrice == null)) costingLabel = "Price Missing";
  else if (args.unitPrice != null) costingLabel = "Cost Available";

  if (hasMaterial && (/CONFIRMED|MAPPED|EXACT_MATCH|VERIFIED_ALIAS/i.test(mappingStatus) || mappingStatus === "")) {
    if (inventoryLabel === "Low Stock" || inventoryLabel === "Out of Stock") {
      return {
        status: "stock",
        label: inventoryLabel,
        mappingLabel: "Matched",
        inventoryLabel,
        costingLabel,
      };
    }
    return {
      status: "matched",
      label: args.materialCode ? `Matched · ${args.materialCode}` : "Matched",
      mappingLabel: "Matched",
      inventoryLabel,
      costingLabel,
    };
  }

  if (/SUGGESTED|EXACT_MATCH|VERIFIED_ALIAS|ALIAS/i.test(mappingStatus) && hasMaterial) {
    return {
      status: "suggested",
      label: "Suggested",
      mappingLabel: "Suggested",
      inventoryLabel,
      costingLabel,
    };
  }

  if (/LOCATION|PLANT|ASSIGNMENT/i.test(mappingStatus) || /LOCATION|PLANT/i.test(missing)) {
    return {
      status: "location",
      label: "Location Assignment Required",
      mappingLabel: "Location Assignment Required",
      inventoryLabel,
      costingLabel,
    };
  }

  if (candidates > 1 || /MULTIPLE|REVIEW|SUGGESTED_MATCH/i.test(mappingStatus)) {
    return {
      status: "review",
      label: "Review Required",
      mappingLabel: "Review Required",
      inventoryLabel,
      costingLabel,
    };
  }

  if (
    !hasMaterial &&
    (missing === "MISSING_MATERIAL" ||
      missing === "NO_MATERIAL_FOUND" ||
      /UNMATCHED|MISSING|PENDING_MATERIAL|NO_MATERIAL/i.test(mappingStatus))
  ) {
    return {
      status: "missing",
      label: "Not Found",
      mappingLabel: "Not Found",
      inventoryLabel,
      costingLabel,
    };
  }

  if (candidates === 1 || /SUGGESTED/i.test(mappingStatus)) {
    return {
      status: "suggested",
      label: "Suggested",
      mappingLabel: "Suggested",
      inventoryLabel,
      costingLabel,
    };
  }

  return {
    status: "review",
    label: "Review Required",
    mappingLabel: "Review Required",
    inventoryLabel,
    costingLabel,
  };
}
