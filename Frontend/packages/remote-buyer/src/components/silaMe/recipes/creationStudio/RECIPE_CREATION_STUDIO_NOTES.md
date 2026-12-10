# Unified Intelligent Recipe Creation Studio

## Audit summary
- Manual Create Recipe: `/sila-recipes/new` → classic **`SilaRecipeWorkspaceShell`** / **`SilaRecipeStudioPresentation`** only (Material Catalog). **Tag** on the recipe picture opens edit mode + live print preview (`RecipeNutritionTagEditor`). No Culinary Intelligence / AI Intelligence on this route.
- AI Recipe Builder: `/sila-recipes/ai-planner` → `CulinaryRecipePlannerWorkspace` → **`SilaRecipeCreationStudio`** with Culinary Intelligence aside (no separate AI Intelligence tab).
- Existing Recipe Master edit: `SilaRecipeWorkspaceShell` / `SilaRecipeStudioPresentation` (versioned Recipe Master path preserved).
- Costing: reuses `calculateDraftCosting` (lifecycle API). No LLM arithmetic.
- Material create / PO: reuses culinary material-request + purchase-order APIs.
- Smart Ingredient Swap / ME Studio / Event P&L remain existing modules (linked from usage tab).

## Delivered
1. Premium 5-area layout (header, KPI strip, tabs, collapsible Culinary Intelligence, sticky footer).
2. Ingredient **data grid** (no oversized cards) with inline mapping status + details drawer.
3. Live commercial KPI strip (cost, food cost %, contribution).
4. Outlet & POS assignment tab (multi kitchen + POS code + menu price on draft payload).
5. Recipe type + operational usage (structure vs usage) with batch / beverage / buffet planners.
6. Create Recipe stays on classic Recipe Studio; AI Builder keeps Creation Studio + Culinary Intelligence aside.
7. Manual draft API works without external AI (`GenerationMode=MANUAL`).
8. Removed leftover “New Recipe” compact header / draft banner when studio is open.
9. Removed “Continue to Material Mapping” as a primary footer CTA (mapping is inline).

## Phase: Premium UI + Intelligent Material Resolution (this delivery)

### Root cause of “No material found”
1. **Auto-match never ran after generation.** `GetWorkspace` sync creates `UNMATCHED` mapping rows immediately, so the frontend treated `lines.length > 0` as “already matched” and skipped `POST .../match`.
2. **Material Master search was literal substring only.** Queries like `Cilantro` and `Heavy Whipping Cream` returned empty even when authorized materials existed (`Coriander Leaves Fresh Local`, `Whipping Cream …`).
3. Synonym coverage for cream / fenugreek / cashew / salt ranking was incomplete in the culinary engine.

### Fixes
- Auto-match unresolved lines on workspace load; force match after AI generation; **AI Match All** toolbar + bulk-accept exact/alias matches.
- Material search expands culinary synonyms + multi-token AND + relevance ranking against live `ItemBuyerMaster`.
- Compact ~60px ingredient rows; technical fields in expandable details; actions reduced to Edit / Swap / More.
- Readiness summary + Resolve Issues sequential drawer; Find Material drawer searches authorized Material Master before Request New Material.
- Chef confirmations create tenant-scoped pending aliases when descriptions differ.
- Header shows **Recipe Creation Studio / Intelligent Culinary Workspace / Culinary Intelligence** (provider names stay in admin setup / diagnostics).
- Uniform white studio background; sticky footer labels Draft / Last Saved / Readiness Status.

### Material Master search evidence (live BuyerSystemDB, 2026-12-05)
| Query | Top authorized hit |
| --- | --- |
| Cilantro | 1004626 Coriander Leaves Fresh Local |
| Heavy Whipping Cream | 1009002 Whipping Cream 35.1% (+ Debic / Ltr variants) |
| Salt | 1009781 Black salt Powder 1Kg (ranked above unsalted butter noise) |
| Cashew | 1012343 Cashew Nut Classic 1kg |
| Kasuri Methi | 1009736 Kasuri Methi MDH100gm |
| Dried Fenugreek Leaves | 1009736 Kasuri Methi MDH100gm |

### Modified surfaces
- Frontend: `creationStudio/*`, `CulinaryAiBuilderOps`, `CulinaryRecipePlannerWorkspace`, `SilaRecipeStudio2Nav`, `SilaRecipeStudio2Workspaces`
- Backend: `SilaCulinaryMaterialService` search + alias learning on confirm
- Python: `ingredient_attributes.py` synonym map + longer-phrase expansion
- No database reset; no parallel matching service; aliases reuse existing culinary alias tables

## Remaining dependencies (reuse existing services; no duplicate engines)
- Location-specific material brand overrides with effective dating UI.
- Full POS candidate search / uniqueness validation grid.
- Deep ME Studio / Event assignment actions from the usage tab.
- Mobile SILA Store compact surface for the same studio.
- Approval package deep-link beyond culinary draft status transitions.
- Optional: migrate Recipe Master **edit** of published recipes into this shell while preserving versioning APIs.
