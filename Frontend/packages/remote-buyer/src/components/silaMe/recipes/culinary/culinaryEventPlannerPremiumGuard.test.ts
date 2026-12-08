/**
 * Guard: Event Studio uses the Recipe Studio / AI Builder premium shell.
 * Run: npx --yes tsx src/components/silaMe/recipes/culinary/culinaryEventPlannerPremiumGuard.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const workspace = readFileSync(join(root, "CulinaryEventPlannerWorkspace.tsx"), "utf8");
const css = readFileSync(join(root, "CulinaryEventPlannerPremium.css"), "utf8");
const landing = readFileSync(join(root, "CulinaryEventBuilderLanding.tsx"), "utf8");
const home = readFileSync(join(root, "CulinaryEventStudioHome.tsx"), "utf8");
const inference = readFileSync(join(root, "culinaryEventBriefInference.ts"), "utf8");
const nav = readFileSync(join(root, "SilaRecipeStudio2Nav.tsx"), "utf8");

assert.match(workspace, /aep-shell/);
assert.match(workspace, /CulinaryEventStudioHome/);
assert.match(workspace, /CulinaryEventBuilderLanding/);
assert.match(workspace, /CulinaryEventStudioPortionPanel/);
assert.match(workspace, /CulinaryEventLivePanel/);
assert.match(workspace, /CulinaryEventReconcilePanel/);
assert.match(workspace, /CulinaryRecurringPlansPanel/);
assert.match(workspace, /getCulinaryPlannerContext/);
assert.match(workspace, /event-studio-tabs/);
assert.match(workspace, /setEventTab\("overview"\)/);
assert.match(workspace, /Portion Planning/);
assert.match(workspace, /Readiness & Procurement/);
assert.match(workspace, /Review & Approval/);
assert.match(workspace, /Live Event/);
assert.match(workspace, /CulinaryEventPlannerPremium\.css/);
assert.match(workspace, /SilaStudioProtoTheme\.css/);
assert.match(workspace, /aep-event-row/);
assert.doesNotMatch(workspace, /setEventTab\("wizard"\)/);
assert.doesNotMatch(workspace, /CulinaryWorkspaceHeader/);
assert.doesNotMatch(workspace, /providerUsed/);
assert.doesNotMatch(workspace, /event-live-stub/);
assert.doesNotMatch(workspace, /event-reconcile-stub/);

assert.match(home, /Event Studio/);
assert.match(home, /event-studio-home/);
assert.match(home, /AI Event Builder/);

assert.match(landing, /What are we planning today\?/);
assert.match(landing, /AI Event Builder/);
assert.match(landing, /event-builder-followups/);
assert.match(landing, /CULINARY INTELLIGENCE/);
assert.doesNotMatch(landing, /Missing mandatory/);

assert.match(inference, /REQUIRES VERIFICATION/);
assert.match(inference, /must not invent|Never invents|does not invent/i);

assert.match(nav, /label: "Event Studio"/);

assert.match(css, /\.aep-shell/);
assert.match(css, /\.aep-compact-bar/);
assert.match(css, /0b6bcb/);

console.log("culinaryEventPlannerPremiumGuard.test.ts: ok");
