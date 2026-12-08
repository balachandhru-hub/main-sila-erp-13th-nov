/**
 * Outstanding functionality closure guards (Phase 3 follow-on).
 * Run: npx --yes tsx src/components/silaMe/recipes/culinary/culinaryOutstandingClosure.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { runChickenShortageScenario } from "./culinaryKitchenConsumptionBridge";

const dir = dirname(fileURLToPath(import.meta.url));
const read = (rel: string) => readFileSync(join(dir, rel), "utf8");
const readInv = (rel: string) => readFileSync(join(dir, "../../inventory", rel), "utf8");
const readMobile = (rel: string) =>
  readFileSync(join(dir, "../../../../../../remote-mobile/src", rel), "utf8");

const chicken = runChickenShortageScenario();
assert.equal(chicken.bridge.alert, "UNEXPLAINED_SHORTAGE");
assert.ok(Math.abs((chicken.bridge.unexplainedShortage ?? 0) - 2.25) < 1e-9);
assert.ok(Math.abs((chicken.bridge.varianceValue ?? 0) - 54) < 1e-9);

assert.match(readInv("silaLocationTabs.ts"), /shortage/);
assert.match(readInv("silaLocationTabs.ts"), /consumption/);
assert.match(readInv("SilaLocationDetail.tsx"), /SilaLocationKitchenPolicyPanel/);
assert.match(readInv("SilaLocationKitchenPolicyPanel.tsx"), /Automatic MSE/);

const apiSrc = read("../../../../api/silaMe/silaKitchenOpsApi.ts");
assert.match(apiSrc, /kitchen-shortage\/evaluate/);
assert.match(apiSrc, /chickenShortageEvaluatePayload/);
assert.match(apiSrc, /openingStock: 2/);
assert.match(apiSrc, /accountedConsumption: 2\.75/);
assert.match(read("CulinaryConsumptionIntelligenceWorkspace.tsx"), /evaluateKitchenShortage/);

const monitor = readFileSync(
  join(dir, "../../../../../../../../Backend/src/Modules/Buyer/Buyer.Application/Features/Shared/SilaKitchenShortageMonitor.cs"),
  "utf8",
);
assert.match(monitor, /MSE_CREATED/);
assert.match(monitor, /DuplicateSuppressed/);
assert.match(monitor, /COUNT_TASK/);
assert.match(monitor, /POLICY_DISABLED/);
assert.doesNotMatch(monitor, /Gemini/);

assert.match(readMobile("screens/kitchen/TodaysKitchenScreen.tsx"), /Today's Kitchen/);
assert.match(readMobile("screens/home/HomeScreen.tsx"), /Today's Kitchen/);
assert.match(readMobile("MobileApp.tsx"), /path=\"kitchen\"/);
assert.match(readMobile("kitchen/kitchenVoiceIntents.ts"), /requiresConfirmation/);
assert.match(readMobile("kitchen/kitchenOfflineQueue.ts"), /PENDING_SYNCHRONIZATION/);
assert.match(readMobile("screens/tasks/EnquiryScreen.tsx"), /Save offline draft/);

console.log("culinaryOutstandingClosure.test.ts: OK");
