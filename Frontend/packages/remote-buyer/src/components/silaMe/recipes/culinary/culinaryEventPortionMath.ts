/**
 * LOCAL-ONLY buffet / event portion calculations.
 * Does not call external AI. Applies yield once at MRP/recipe layer, not here.
 */

export type PortionRoundingMode = "NONE" | "CEIL" | "FLOOR" | "ROUND";

export interface PortionLineInput {
  guestCount: number;
  participationPercent: number;
  servingsPerParticipant: number;
  productionBufferPercent: number;
  portionSize: number;
  portionUom: string;
  rounding?: PortionRoundingMode;
  batchSize?: number | null;
}

export interface PortionLineResult {
  expectedServings: number;
  plannedServings: number;
  requiredUsableOutput: number;
  requiredUsableOutputDisplay: number;
  requiredUsableOutputUom: string;
  informationType: "CALCULATED DATA";
}

function applyRounding(value: number, mode: PortionRoundingMode = "CEIL"): number {
  if (!Number.isFinite(value)) return 0;
  switch (mode) {
    case "NONE":
      return value;
    case "FLOOR":
      return Math.floor(value);
    case "ROUND":
      return Math.round(value);
    case "CEIL":
    default:
      return Math.ceil(value);
  }
}

/** Expected servings before production buffer. */
export function calcExpectedServings(
  guestCount: number,
  participationPercent: number,
  servingsPerParticipant: number,
): number {
  const guests = Math.max(0, guestCount || 0);
  const participation = Math.max(0, participationPercent || 0) / 100;
  const servings = Math.max(0, servingsPerParticipant || 0);
  return guests * participation * servings;
}

/** Planned servings including production buffer (not guest variance). */
export function calcPlannedServings(expectedServings: number, productionBufferPercent: number): number {
  const buffer = Math.max(0, productionBufferPercent || 0) / 100;
  return expectedServings * (1 + buffer);
}

/** Required usable output in portion UOM units (e.g. grams). */
export function calcRequiredUsableOutput(plannedServings: number, portionSize: number): number {
  return Math.max(0, plannedServings) * Math.max(0, portionSize || 0);
}

/** Convert mass/volume for display only — does not invent UOM mappings. */
export function normalizeUsableOutput(
  qty: number,
  portionUom: string,
): { value: number; uom: string } {
  const uom = (portionUom || "").toUpperCase();
  if (uom === "G" || uom === "GRAM" || uom === "GRAMS") {
    return { value: qty / 1000, uom: "KG" };
  }
  if (uom === "ML" || uom === "MILLILITRE" || uom === "MILLILITER") {
    return { value: qty / 1000, uom: "L" };
  }
  return { value: qty, uom: portionUom || "EA" };
}

export function calcPortionLine(input: PortionLineInput): PortionLineResult {
  const expectedServings = calcExpectedServings(
    input.guestCount,
    input.participationPercent,
    input.servingsPerParticipant,
  );
  let plannedServings = calcPlannedServings(expectedServings, input.productionBufferPercent);
  if (input.batchSize && input.batchSize > 0) {
    plannedServings = Math.ceil(plannedServings / input.batchSize) * input.batchSize;
  } else {
    plannedServings = applyRounding(plannedServings, input.rounding ?? "CEIL");
  }
  const requiredUsableOutput = calcRequiredUsableOutput(plannedServings, input.portionSize);
  const normalized = normalizeUsableOutput(requiredUsableOutput, input.portionUom);
  return {
    expectedServings,
    plannedServings,
    requiredUsableOutput,
    requiredUsableOutputDisplay: normalized.value,
    requiredUsableOutputUom: normalized.uom,
    informationType: "CALCULATED DATA",
  };
}

/** Guest variance tolerance is a separate parameter from production buffer. */
export function calcGuestBand(
  expectedGuests: number,
  guestVarianceTolerancePercent: number,
): { minGuests: number; maxGuests: number } {
  const base = Math.max(0, expectedGuests || 0);
  const tol = Math.max(0, guestVarianceTolerancePercent || 0) / 100;
  return {
    minGuests: Math.max(0, Math.floor(base * (1 - tol))),
    maxGuests: Math.ceil(base * (1 + tol)),
  };
}

/** Food cost per guest when cost is known; null when cost incomplete (never invent 0). */
export function calcFoodCostPerGuest(
  totalFoodCost: number | null | undefined,
  planningGuests: number,
): number | null {
  if (totalFoodCost == null || !Number.isFinite(totalFoodCost)) return null;
  if (!planningGuests || planningGuests <= 0) return null;
  return totalFoodCost / planningGuests;
}
