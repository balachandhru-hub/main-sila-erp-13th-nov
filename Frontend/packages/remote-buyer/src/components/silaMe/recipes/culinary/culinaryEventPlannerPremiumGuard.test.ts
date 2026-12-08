/**
 * Guard: AI Event Planner uses the Recipe Studio / AI Builder premium shell.
 * Run: npx --yes tsx src/components/silaMe/recipes/culinary/culinaryEventPlannerPremiumGuard.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const workspace = readFileSync(join(root, "CulinaryEventPlannerWorkspace.tsx"), "utf8");
const css = readFileSync(join(root, "CulinaryEventPlannerPremium.css"), "utf8");

assert.match(workspace, /aep-shell/);
assert.match(workspace, /aep-hero/);
assert.match(workspace, /What event are we planning\?/);
assert.match(workspace, /CulinaryEventPlannerPremium\.css/);
assert.match(workspace, /SilaStudioProtoTheme\.css/);
assert.match(workspace, /aep-event-row/);
assert.doesNotMatch(workspace, /CulinaryWorkspaceHeader/);

assert.match(css, /\.aep-shell/);
assert.match(css, /\.aep-hero/);
assert.match(css, /0b6bcb/);
assert.match(css, /box-shadow/);

console.log("culinaryEventPlannerPremiumGuard.test.ts: ok");
