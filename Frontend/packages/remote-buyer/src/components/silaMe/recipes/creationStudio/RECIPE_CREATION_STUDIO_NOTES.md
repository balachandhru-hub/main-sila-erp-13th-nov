# Unified Intelligent Recipe Creation Studio

## Audit summary
- Manual Create Recipe: `/sila-recipes/new` → `RecipeCreationStudioEntry` → empty culinary draft (`POST .../drafts/manual`) → **`SilaRecipeCreationStudio`**.
- AI Recipe Builder: `CulinaryRecipePlannerWorkspace` landing → generate → same **`SilaRecipeCreationStudio`**.
- Existing Recipe Master edit: still `SilaRecipeWorkspaceShell` / `SilaRecipeStudioPresentation` (versioned Recipe Master path preserved).
- Costing: reuses `calculateDraftCosting` (lifecycle API). No LLM arithmetic.
- Material create / PO: reuses culinary material-request + purchase-order APIs.
- Smart Ingredient Swap / ME Studio / Event P&L remain existing modules (linked from usage tab).

## Delivered
1. Premium 5-area layout (header, KPI strip, tabs, collapsible Culinary Intelligence, sticky footer).
2. Ingredient **data grid** (no oversized cards) with inline mapping status + details drawer.
3. Live commercial KPI strip (cost, food cost %, contribution).
4. Outlet & POS assignment tab (multi kitchen + POS code + menu price on draft payload).
5. Recipe type + operational usage (structure vs usage) with batch / beverage / buffet planners.
6. Create Recipe and AI Builder open the **same** studio shell.
7. Manual draft API works without external AI (`GenerationMode=MANUAL`).
8. Removed leftover “New Recipe” compact header / draft banner when studio is open.
9. Removed “Continue to Material Mapping” as a primary footer CTA (mapping is inline).

## Remaining dependencies (reuse existing services; no duplicate engines)
- Location-specific material brand overrides with effective dating UI.
- Full POS candidate search / uniqueness validation grid.
- Deep ME Studio / Event assignment actions from the usage tab.
- Mobile SILA Store compact surface for the same studio.
- Approval package deep-link beyond culinary draft status transitions.
- Optional: migrate Recipe Master **edit** of published recipes into this shell while preserving versioning APIs.
