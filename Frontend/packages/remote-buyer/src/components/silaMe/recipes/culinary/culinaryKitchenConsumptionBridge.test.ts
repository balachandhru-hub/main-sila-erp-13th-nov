/**
 * Phase 3 local kitchen consumption bridge acceptance checks.
 * Run: npx --yes tsx src/components/silaMe/recipes/culinary/culinaryKitchenConsumptionBridge.test.ts
 */
import assert from "node:assert/strict";
import {
  calcKitchenStockBridge,
  calcNetPurchaseRequirement,
  calcTheoreticalConsumptionGrams,
  gramsToKg,
  runChickenShortageScenario,
  shouldHoldPrForShortageEnquiry,
} from "./culinaryKitchenConsumptionBridge";

// TEST 12 — chicken 5 KG scenario
const result = runChickenShortageScenario();
assert.ok(Math.abs(result.theoreticalConsumptionKg - 2.75) < 1e-9);
assert.equal(result.bridge.totalAvailable, 5);
assert.ok(Math.abs(result.bridge.expectedClosing - 2.25) < 1e-9);
assert.ok(Math.abs((result.bridge.unexplainedShortage ?? -1) - 2.25) < 1e-9);
assert.ok(Math.abs((result.bridge.varianceAgainstAvailablePercent ?? -1) - 45) < 1e-9);
assert.ok(Math.abs((result.bridge.varianceValue ?? -1) - 54) < 1e-9);
assert.equal(result.bridge.alert, "UNEXPLAINED_SHORTAGE");
assert.equal(result.shouldCreateShortageEnquiry, true);

// TEST 01/02 — POS portion explosion
const grams = calcTheoreticalConsumptionGrams([
  { dishName: "A", portions: 5, gramsPerPortion: 200 },
  { dishName: "B", portions: 2, gramsPerPortion: 350 },
]);
assert.ok(Math.abs(gramsToKg(grams) - 1.7) < 1e-9);

// TEST 27 — low stock alone is not unexplained shortage
const low = calcKitchenStockBridge({
  openingStock: 1,
  receipts: 0,
  accountedConsumption: 0,
  physicalStock: null,
  minimumStock: 5,
  availableToUse: 1,
});
assert.equal(low.alert, "LOW_STOCK");
assert.equal(low.unexplainedShortage, null);

// TEST 28 — predicted shortage
const predicted = calcKitchenStockBridge({
  openingStock: 2,
  receipts: 0,
  accountedConsumption: 0,
  physicalStock: null,
  projectedDemand: 10,
  availableToUse: 2,
});
assert.equal(predicted.alert, "PREDICTED_SHORTAGE");

// TEST 29 — missing physical count
const missingPhysical = calcKitchenStockBridge({
  openingStock: 2,
  receipts: 3,
  accountedConsumption: 2.75,
  physicalStock: null,
});
assert.equal(missingPhysical.informationTypes.physicalStock, "REQUIRES VERIFICATION");
assert.notEqual(missingPhysical.alert, "UNEXPLAINED_SHORTAGE");

// TEST 22/23 — internal before external
const net = calcNetPurchaseRequirement({
  upcomingDemand: 10,
  availableToUse: 1,
  incomingConfirmed: 0,
  openPrQty: 0,
  openPoQty: 0,
  internalTransferEligible: 6,
});
assert.equal(net.recommendedInternalTransferQty, 6);
assert.equal(net.recommendedExternalQty, 3);
assert.equal(net.informationType, "CALCULATED DATA");

// TEST 32 soft-gate
const gate = shouldHoldPrForShortageEnquiry({
  unexplainedShortageQty: 2.25,
  openShortageEnquiry: false,
  emergencyReleaseAuthorized: false,
});
assert.equal(gate.hold, true);

// TEST 25/26 — emergency release keeps enquiry open semantically
const emergency = shouldHoldPrForShortageEnquiry({
  unexplainedShortageQty: 2.25,
  openShortageEnquiry: true,
  emergencyReleaseAuthorized: true,
});
assert.equal(emergency.hold, false);
assert.equal(emergency.allowConditional, true);
assert.match(emergency.reason, /enquiry remains open/i);

console.log("culinaryKitchenConsumptionBridge.test.ts: OK");
