/**
 * Inventory dashboard benchmark, Action Center, live inventory scope and drawer guards.
 * Run: npx --yes tsx src/components/silaMe/inventory/silaInventoryScopeUi.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = dirname(fileURLToPath(import.meta.url));
const read = (name: string) => readFileSync(join(dir, name), "utf8");
const live = read("SilaLiveInventory.tsx");
const cc = read("SilaInventoryCommandCenter.tsx");
const dashboard = read("SilaInventoryDashboard.tsx");
const actions = read("SilaDashboardActions.tsx");
const workspace = readFileSync(join(dir, "..", "SilaMeWorkspace.tsx"), "utf8");
const addon = readFileSync(join(dir, "..", "useSilaMeAddon.ts"), "utf8");
const buyerDashboard = readFileSync(join(dir, "..", "..", "BuyerDashboard.tsx"), "utf8");

// Dashboard: Cluster Portfolio Benchmark, compact + exact valuation, collapsed Action Center.
assert.match(dashboard, /SilaClusterBenchmark/);
assert.match(dashboard, /kpi-valuation-exact/);
assert.match(actions, /useState\(false\)/, "Action Center starts minimized");
assert.match(actions, /sinv-actions-body/);
assert.match(dashboard, /SilaLocationTreePicker/, "hierarchical location picker");
assert.doesNotMatch(dashboard, /<option value="">All my locations/);
assert.ok(dashboard.indexOf("<SilaClusterBenchmark") < dashboard.indexOf("<SilaStockHealthCard"), "benchmark sits before stock health");
assert.match(read("SilaDashboardReplenishment.tsx"), /sinv-replenishment-body[\s\S]*hidden=\{!expanded\}/, "Replenishment can be minimized");

// Live inventory: admins default to every location, outlet users get "Source others".
assert.match(workspace, /canViewAll=\{role === "admin"/);
assert.match(live, /if \(homeLoc && !canViewAll\) setSelection/);
assert.match(live, /defaultSelection\(tree, data/, "wide-access roles start on the hierarchy default");
assert.match(cc, /SilaLocationTreePicker/, "live inventory uses the same hierarchy picker as the dashboard");
assert.doesNotMatch(cc, /aria-label="Outlet"/);
assert.match(live, /allLocations: !locationId && \(canViewAll \|\| multiScope\)/);
assert.match(cc, /data-testid="source-others"/);
assert.ok(cc.indexOf("Executive Ledger") < cc.indexOf("Source others"), "checkbox sits after the lens switch");
assert.match(cc, /All locations/);
assert.match(cc, /compactMoney\(home\.stockValue/);
assert.match(cc, /kpi-valuation-exact/);

// Material drawer: aligned, grouped actions.
assert.match(cc, /data-testid="drawer-actions"/);
assert.match(cc, /lic-drawer__grid--3/);

// SILA ME navigation does not collapse while the add-on check is loading or fails.
assert.match(buyerDashboard, /silaMeActive/);
assert.match(addon, /sessionStorage/);
const authStore = readFileSync(join(dir, "..", "..", "..", "store", "useBuyerAuthStore.ts"), "utf8");
assert.match(authStore, /PROFILE_RETRY_DELAYS_MS/, "the profile that decides the role-based menus is retried");
assert.match(buyerDashboard, /readCachedBuyerRoleName/);

console.log("silaInventoryScopeUi.test.ts: ok");
