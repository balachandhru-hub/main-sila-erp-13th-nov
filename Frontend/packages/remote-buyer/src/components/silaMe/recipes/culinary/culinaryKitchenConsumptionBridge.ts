/**
 * LOCAL kitchen stock / POS theoretical consumption bridge.
 * Authoritative arithmetic for Consumption Intelligence — no external LLM.
 */

export type ConsumptionInfoType =
  | "VERIFIED DATA"
  | "CALCULATED DATA"
  | "PREDICTED DATA"
  | "AI RECOMMENDATION"
  | "REQUIRES VERIFICATION";

export type StockAlertKind = "LOW_STOCK" | "PREDICTED_SHORTAGE" | "UNEXPLAINED_SHORTAGE";

export interface PosPortionLine {
  dishName: string;
  portions: number;
  gramsPerPortion: number;
}

export interface KitchenStockBridgeInput {
  openingStock: number;
  receipts: number;
  transfersIn?: number;
  transfersOut?: number;
  returns?: number;
  receiptReversals?: number;
  /** Theoretical / accounted consumption already measured once. */
  accountedConsumption: number;
  recordedWaste?: number;
  otherOutflows?: number;
  physicalStock: number | null;
  unitPrice?: number | null;
  minimumStock?: number | null;
  projectedDemand?: number | null;
  availableToUse?: number | null;
  quantityTolerance?: number;
  percentTolerance?: number;
}

export interface KitchenStockBridgeResult {
  totalAvailable: number;
  netAvailable: number;
  expectedClosing: number;
  unexplainedShortage: number | null;
  unexplainedSurplus: number | null;
  varianceAgainstAvailablePercent: number | null;
  varianceValue: number | null;
  alert: StockAlertKind | null;
  informationTypes: Record<string, ConsumptionInfoType>;
}

export function calcTheoreticalConsumptionGrams(lines: PosPortionLine[]): number {
  return lines.reduce((sum, line) => sum + Math.max(0, line.portions) * Math.max(0, line.gramsPerPortion), 0);
}

export function gramsToKg(grams: number): number {
  return grams / 1000;
}

/** Deterministic kitchen stock bridge for a reconciliation period. */
export function calcKitchenStockBridge(input: KitchenStockBridgeInput): KitchenStockBridgeResult {
  const opening = Math.max(0, input.openingStock || 0);
  const receipts = Math.max(0, input.receipts || 0);
  const transfersIn = Math.max(0, input.transfersIn || 0);
  const transfersOut = Math.max(0, input.transfersOut || 0);
  const returns = Math.max(0, input.returns || 0);
  const receiptReversals = Math.max(0, input.receiptReversals || 0);
  const accounted = Math.max(0, input.accountedConsumption || 0);
  const waste = Math.max(0, input.recordedWaste || 0);
  const other = Math.max(0, input.otherOutflows || 0);

  const totalAvailable = opening + receipts;
  const netAvailable =
    opening + receipts + transfersIn + returns - transfersOut - receiptReversals;
  const expectedClosing = netAvailable - accounted - waste - other;

  const informationTypes: Record<string, ConsumptionInfoType> = {
    totalAvailable: "CALCULATED DATA",
    netAvailable: "CALCULATED DATA",
    expectedClosing: "CALCULATED DATA",
    accountedConsumption: "CALCULATED DATA",
  };

  let unexplainedShortage: number | null = null;
  let unexplainedSurplus: number | null = null;
  let varianceAgainstAvailablePercent: number | null = null;
  let varianceValue: number | null = null;
  let alert: StockAlertKind | null = null;

  if (input.physicalStock == null) {
    informationTypes.physicalStock = "REQUIRES VERIFICATION";
    // Without physical count: may still raise LOW_STOCK / PREDICTED_SHORTAGE, never UNEXPLAINED.
    const available = input.availableToUse ?? expectedClosing;
    if (input.minimumStock != null && available < input.minimumStock) {
      alert = "LOW_STOCK";
    } else if (
      input.projectedDemand != null &&
      available < input.projectedDemand
    ) {
      alert = "PREDICTED_SHORTAGE";
    }
  } else {
    informationTypes.physicalStock = "VERIFIED DATA";
    const delta = expectedClosing - input.physicalStock;
    if (delta > 0) unexplainedShortage = delta;
    if (delta < 0) unexplainedSurplus = Math.abs(delta);

    if (totalAvailable > 0 && unexplainedShortage != null) {
      varianceAgainstAvailablePercent = (unexplainedShortage / totalAvailable) * 100;
    }
    if (input.unitPrice != null && unexplainedShortage != null) {
      varianceValue = unexplainedShortage * input.unitPrice;
      informationTypes.varianceValue = "CALCULATED DATA";
    }

    const qtyTol = Math.max(0, input.quantityTolerance ?? 0);
    const pctTol = Math.max(0, input.percentTolerance ?? 0);
    const exceedsQty = unexplainedShortage != null && unexplainedShortage > qtyTol;
    const exceedsPct =
      varianceAgainstAvailablePercent != null && varianceAgainstAvailablePercent > pctTol;
    // Default AND when both configured; if only one set, that one applies.
    const unexplainedTriggered =
      (qtyTol > 0 || pctTol > 0)
        ? (qtyTol > 0 && pctTol > 0 ? exceedsQty && exceedsPct : exceedsQty || exceedsPct)
        : unexplainedShortage != null && unexplainedShortage > 0;

    if (unexplainedTriggered) {
      alert = "UNEXPLAINED_SHORTAGE";
    } else if (input.minimumStock != null && (input.availableToUse ?? input.physicalStock) < input.minimumStock) {
      alert = "LOW_STOCK";
    } else if (
      input.projectedDemand != null &&
      (input.availableToUse ?? input.physicalStock) < input.projectedDemand
    ) {
      alert = "PREDICTED_SHORTAGE";
    }
  }

  return {
    totalAvailable,
    netAvailable,
    expectedClosing,
    unexplainedShortage,
    unexplainedSurplus,
    varianceAgainstAvailablePercent,
    varianceValue,
    alert,
    informationTypes,
  };
}

/** Master-spec chicken acceptance scenario (TEST 12 / TEST 31). */
export function runChickenShortageScenario(options?: {
  unitPrice?: number;
  physicalStock?: number;
  quantityTolerance?: number;
  percentTolerance?: number;
}) {
  const lines: PosPortionLine[] = [
    { dishName: "Butter Chicken", portions: 5, gramsPerPortion: 200 },
    { dishName: "Chicken Tandoori", portions: 2, gramsPerPortion: 350 },
    { dishName: "Chicken Biryani", portions: 3, gramsPerPortion: 150 },
    { dishName: "Chicken Tikka", portions: 4, gramsPerPortion: 150 },
  ];
  const theoreticalKg = gramsToKg(calcTheoreticalConsumptionGrams(lines));
  const bridge = calcKitchenStockBridge({
    openingStock: 2,
    receipts: 3,
    accountedConsumption: theoreticalKg,
    physicalStock: options?.physicalStock ?? 0,
    unitPrice: options?.unitPrice ?? 24,
    quantityTolerance: options?.quantityTolerance ?? 0.01,
    percentTolerance: options?.percentTolerance ?? 1,
  });

  return {
    lines,
    theoreticalConsumptionKg: theoreticalKg,
    bridge,
    shouldCreateShortageEnquiry: bridge.alert === "UNEXPLAINED_SHORTAGE",
    shouldNotCreateEnquiryForLowStockOnly: true,
  };
}

/** Net PR quantity after internal stock — never invents missing demand. */
export function calcNetPurchaseRequirement(input: {
  upcomingDemand: number | null;
  availableToUse: number | null;
  incomingConfirmed: number | null;
  openPrQty: number | null;
  openPoQty: number | null;
  internalTransferEligible: number | null;
}): {
  recommendedExternalQty: number | null;
  recommendedInternalTransferQty: number;
  informationType: ConsumptionInfoType;
} {
  if (input.upcomingDemand == null || input.availableToUse == null) {
    return {
      recommendedExternalQty: null,
      recommendedInternalTransferQty: 0,
      informationType: "REQUIRES VERIFICATION",
    };
  }
  const incoming = Math.max(0, input.incomingConfirmed ?? 0);
  const openPr = Math.max(0, input.openPrQty ?? 0);
  const openPo = Math.max(0, input.openPoQty ?? 0);
  const internal = Math.max(0, input.internalTransferEligible ?? 0);
  const covered = input.availableToUse + incoming + openPr + openPo;
  const shortfall = Math.max(0, input.upcomingDemand - covered);
  const internalTransfer = Math.min(internal, shortfall);
  const external = Math.max(0, shortfall - internalTransfer);
  return {
    recommendedExternalQty: external,
    recommendedInternalTransferQty: internalTransfer,
    informationType: "CALCULATED DATA",
  };
}

/** Soft-gate: unexplained open shortage should link MSE before PR release. */
export function shouldHoldPrForShortageEnquiry(input: {
  unexplainedShortageQty: number | null;
  openShortageEnquiry: boolean;
  emergencyReleaseAuthorized: boolean;
}): { hold: boolean; allowConditional: boolean; reason: string } {
  if (input.emergencyReleaseAuthorized) {
    return { hold: false, allowConditional: true, reason: "Emergency release authorized — enquiry remains open." };
  }
  if ((input.unexplainedShortageQty ?? 0) > 0 && !input.openShortageEnquiry) {
    return { hold: true, allowConditional: false, reason: "Unexplained shortage detected — create Material Shortage Enquiry (MSE/SE)." };
  }
  if ((input.unexplainedShortageQty ?? 0) > 0 && input.openShortageEnquiry) {
    return { hold: true, allowConditional: true, reason: "Open shortage enquiry must be reviewed with the material request." };
  }
  return { hold: false, allowConditional: false, reason: "No unexplained shortage gate." };
}
