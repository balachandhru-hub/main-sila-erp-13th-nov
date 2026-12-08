/**
 * Guard: Autonomous Event Studio UX contracts.
 * Run: npx --yes tsx src/components/silaMe/recipes/culinary/culinaryEventPlannerPremiumGuard.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const workspace = readFileSync(join(root, "CulinaryEventPlannerWorkspace.tsx"), "utf8");
const landing = readFileSync(join(root, "CulinaryEventBuilderLanding.tsx"), "utf8");
const home = readFileSync(join(root, "CulinaryEventStudioHome.tsx"), "utf8");
const planner = readFileSync(join(root, "culinaryEventAutonomousPlanner.ts"), "utf8");
const nav = readFileSync(join(root, "SilaRecipeStudio2Nav.tsx"), "utf8");

assert.match(workspace, /CulinaryEventStudioHome/);
assert.match(workspace, /runAutonomousEventPlan/);
assert.match(workspace, /recalculateEventDependencies/);
assert.match(workspace, /Prepare My Event|handlePrepareMyEvent/);
assert.match(workspace, /event-culinary-assistant/);
assert.match(workspace, /Ingredients/);
assert.doesNotMatch(workspace, /Interpret brief/);
assert.doesNotMatch(workspace, /setEventTab\("wizard"\)/);

assert.match(home, /Prepare My Event/);
assert.match(home, /What are we planning today\?/);
assert.doesNotMatch(home, /Interpret brief/);
assert.doesNotMatch(home, /Local engines validate/);

assert.match(landing, /Prepare My Event/);
assert.match(landing, /event-prepare-progress/);
assert.doesNotMatch(landing, /Interpret brief/);
assert.doesNotMatch(landing, /Missing mandatory/);
assert.doesNotMatch(landing, /Local extraction first/);

assert.match(planner, /generateCulinaryAiMenu/);
assert.match(planner, /applyToMenu: true/);
assert.match(planner, /getCulinaryEventReadiness/);
assert.match(planner, /simulateCulinaryEvent/);

assert.match(nav, /label: "Event Studio"/);

console.log("culinaryEventPlannerPremiumGuard.test.ts: ok");
