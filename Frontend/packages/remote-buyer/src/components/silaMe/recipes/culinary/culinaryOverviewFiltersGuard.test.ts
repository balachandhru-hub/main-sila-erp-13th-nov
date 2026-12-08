/**
 * Guard: Recipe Studio overview Property/Outlet/Kitchen use live Location Master cascade.
 * Run: npx --yes tsx src/components/silaMe/recipes/culinary/culinaryOverviewFiltersGuard.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const overview = readFileSync(join(__dirname, "CulinaryOverviewWorkspace.tsx"), "utf8");

assert.match(overview, /getMyLocations/);
assert.match(overview, /getProperties/);
assert.match(overview, /SilaSearchableSelect/);
assert.match(overview, /culinary-overview-filters/);
assert.match(overview, /changeProperty/);
assert.match(overview, /changeOutlet/);
assert.match(overview, /isOutletLocation/);
assert.match(overview, /isKitchenLocation/);
assert.doesNotMatch(overview, /Flagship Hotel/);
assert.doesNotMatch(overview, /Grand Ballroom/);
assert.doesNotMatch(overview, /Banquet Kitchen/);

const reassign = readFileSync(
  join(__dirname, "../swap/SilaRecipeOutletReassign.tsx"),
  "utf8",
);
assert.match(reassign, /recipe-outlet-reassign-property/);
assert.match(reassign, /propertyFilter/);

console.log("culinaryOverviewFiltersGuard.test.ts: ok");
