/**
 * Phase 3 Consumption Intelligence wiring guards.
 * Run: npx --yes tsx src/components/silaMe/recipes/culinary/culinaryPhase3Consumption.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseSilaRecipePath, silaRecipeCulinaryPath } from "../silaRecipeRoutes";
import { getIntelligenceFocusMeta } from "./culinaryIntelligenceFocus";
import { runChickenShortageScenario, shouldHoldPrForShortageEnquiry } from "./culinaryKitchenConsumptionBridge";

const dir = dirname(fileURLToPath(import.meta.url));
const read = (rel: string) => readFileSync(join(dir, rel), "utf8");

assert.deepEqual(parseSilaRecipePath(silaRecipeCulinaryPath("consumption")), { kind: "consumption" });

const focus = getIntelligenceFocusMeta("consumption");
assert.ok(focus);
assert.equal(focus!.title, "Consumption Intelligence");
assert.ok(focus!.siblings.some((s) => s.kind === "consumption"));

const nav = read("SilaRecipeStudio2Nav.tsx");
assert.match(nav, /id:\s*"consumption"/);
assert.match(nav, /Consumption Intelligence/);

const workspaces = read("SilaRecipeStudio2Workspaces.tsx");
assert.match(workspaces, /CulinaryConsumptionIntelligenceWorkspace/);
assert.match(workspaces, /case "consumption"/);

const workspace = read("CulinaryConsumptionIntelligenceWorkspace.tsx");
assert.match(workspace, /CULINARY INTELLIGENCE/);
assert.match(workspace, /getEnquiries/);
assert.match(workspace, /respondEnquiry/);
assert.match(workspace, /reviewEnquiry/);
assert.match(workspace, /Material Shortage Enquir/);
assert.match(workspace, /Daily Kitchen Closing/);
assert.match(workspace, /Action Centre/);
assert.doesNotMatch(workspace, /\bGemini\b/);

const chicken = runChickenShortageScenario();
assert.equal(chicken.bridge.alert, "UNEXPLAINED_SHORTAGE");
assert.equal(shouldHoldPrForShortageEnquiry({
  unexplainedShortageQty: chicken.bridge.unexplainedShortage,
  openShortageEnquiry: false,
  emergencyReleaseAuthorized: false,
}).hold, true);

console.log("culinaryPhase3Consumption.test.ts: OK");
