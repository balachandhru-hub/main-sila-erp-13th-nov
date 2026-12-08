/**
 * Guard: Event Studio UX standardization against AI Recipe Builder patterns.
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

assert.match(workspace, /RecipeCreationStudio\.css/);
assert.match(workspace, /CulinaryAiRecipeBuilderLanding\.css/);
assert.match(workspace, /rcs-shell--ai-draft/);
assert.match(workspace, /rcs-footer/);
assert.match(workspace, /rcs-intel/);
assert.match(workspace, /event-assistant-compare/);
assert.match(workspace, /runAutonomousEventPlan/);
assert.match(workspace, /Menu planning preferences/);
assert.doesNotMatch(workspace, /Interpret brief/);
assert.doesNotMatch(workspace, /MILP/);
assert.doesNotMatch(workspace, /Generate & Apply/);
assert.doesNotMatch(workspace, /Run MILP Optimization/);
assert.doesNotMatch(workspace, /Preview AI Menu/);

assert.match(home, /Create Event/);
assert.match(home, /Generate Event Plan/);
assert.match(home, /event-studio-create-event/);
assert.equal((home.match(/Create Event/g) || []).length, 1);
assert.doesNotMatch(home, /Interpret brief/);

assert.match(landing, /What are we planning today\?/);
assert.match(landing, /Generate Event Plan/);
assert.match(landing, /arb-landing/);
assert.match(landing, /Balanced/);
assert.match(landing, /Economical/);
assert.doesNotMatch(landing, /Interpret brief/);
assert.doesNotMatch(landing, /Run MILP/);
assert.doesNotMatch(landing, /comma-separated/i);

assert.match(planner, /applyToMenu: true/);
assert.match(planner, /generateCulinaryAiMenu/);

console.log("culinaryEventPlannerPremiumGuard.test.ts: ok");
