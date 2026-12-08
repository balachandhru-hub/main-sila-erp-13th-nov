/**
 * Run: npx --yes tsx src/components/silaMe/recipes/culinary/culinaryEventPortionMath.test.ts
 */
import assert from "node:assert/strict";
import {
  calcExpectedServings,
  calcFoodCostPerGuest,
  calcGuestBand,
  calcPortionLine,
  calcPlannedServings,
  calcRequiredUsableOutput,
} from "./culinaryEventPortionMath";

// Master-spec buffet example: 1000 guests, 65% pasta, 1 serving, 150g, 5% buffer
assert.equal(calcExpectedServings(1000, 65, 1), 650);
assert.equal(calcPlannedServings(650, 5), 682.5);
assert.equal(calcRequiredUsableOutput(682.5, 150), 102375);

const pasta = calcPortionLine({
  guestCount: 1000,
  participationPercent: 65,
  servingsPerParticipant: 1,
  productionBufferPercent: 5,
  portionSize: 150,
  portionUom: "G",
  rounding: "CEIL",
});
assert.equal(pasta.expectedServings, 650);
assert.equal(pasta.plannedServings, 683); // ceil(682.5)
assert.equal(pasta.requiredUsableOutput, 683 * 150);
assert.equal(pasta.requiredUsableOutputUom, "KG");
assert.ok(Math.abs(pasta.requiredUsableOutputDisplay - 102.45) < 0.001);
assert.equal(pasta.informationType, "CALCULATED DATA");

const band = calcGuestBand(1000, 10);
assert.equal(band.minGuests, 900);
assert.equal(band.maxGuests, 1100);

assert.equal(calcFoodCostPerGuest(null, 1000), null, "missing cost must not become 0");
assert.equal(calcFoodCostPerGuest(5000, 1000), 5);

console.log("culinaryEventPortionMath.test.ts: ok");
