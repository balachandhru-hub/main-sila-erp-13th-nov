/**
 * Guards for the Inventory Control Center (dashboard) layout that follows the command center prototype.
 * Run: npx --yes tsx src/components/silaMe/inventory/silaInventoryControlCenterUi.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = dirname(fileURLToPath(import.meta.url));
const read = (rel: string) => readFileSync(join(dir, rel), "utf8");

const dashboard = read("SilaInventoryDashboard.tsx");
assert.match(dashboard, /Inventory Control Center/);
assert.match(dashboard, /className="lic-page lic-dash/);
assert.match(dashboard, /className="lic-bento"/);
assert.match(dashboard, /Store health &amp; par coverage/);
assert.match(dashboard, /Supply chain &amp; movement/);
assert.match(dashboard, /Live outlet valuation &amp; sync/);
assert.match(dashboard, /lic-omni/);
assert.match(dashboard, /SAP \{error \? "Offline" : "Live"\}/);
assert.match(dashboard, /Stock Count/);
assert.match(dashboard, /SilaStockHealthCard/);
assert.match(dashboard, /SilaDashboardActions/);
assert.match(dashboard, /SilaDashboardReplenishment/);
assert.match(dashboard, /SilaInventoryCommandCenter\.css/);

const css = read("SilaInventoryCommandCenter.css");
assert.match(css, /\.lic-dash__control/);
assert.match(css, /\.lic-kpi__split--4/);

console.log("silaInventoryControlCenterUi.test.ts: ok");
