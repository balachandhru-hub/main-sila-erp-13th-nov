# Location Master 2.0 – audit and delivery status

## LM.1 audit

Location Master (`InventoryLocation`, table `buyersystem.inventory_locations`) already owned: type (STORE / OUTLET / VENUE),
property and outlet, store category, storage location code, parent, GL / cost / profit center, `Transfer`, `Sales`,
`Inventory`, `Consumption` flags, product stocking (`SilaLocationStockingDialog`) and user assignment (`SilaLocationUsersDialog`).
Goods Issue cost centers lived on a separate screen (storage mapping, then plant mapping) with `location.CostCenter` as fallback.

### Configuration ownership matrix

| Configuration | Owner after LM.1-LM.3 | Notes |
| --- | --- | --- |
| General info (short name, category, business unit, manager, contacts, address, time zone, calendar, hours, effective dates) | Location Master, General tab | New nullable columns |
| Organization (company, plant, currency, purchasing org/group, controlling and valuation area, GL, cost, profit center) | Location Master, Organization tab | Company and plant come from the property |
| Capabilities (Inventory, Transfer, Receiving, Procurement, Goods Issue, Recipe, Menu Engineering, Production, POS, Waste, AI) | Location Master, Inventory configuration tab | Nullable; resolved location, then nearest parent, then derived default |
| Product stock levels | Location Master (read-only view, opens existing stocking dialog) | Effective-dated levels are pending |
| Goods Issue cost center | Resolved by `SilaGoodsIssueCostCenterRules.ResolveDetailedAsync`, previewed in Location Master | Legacy mapping screen stays until validated |
| User access | Location Master (existing assignment dialog) | Roles and permission matrix pending |

## Delivered in this slice

- Backend: migration `20261207010000_SilaLocationMaster2General` (idempotent, additive, backward compatible), capability
  resolution with parent inheritance, hierarchy rules (same property, active, no cycles, depth up to 6), general validation,
  deterministic readiness checks, cost-center preview and the endpoints `GET /locations/configuration` and
  `GET /locations/{id}/goods-issue-cost-center`. Writes keep unsent fields, an empty string clears a text field and
  `inheritCapabilities` returns a flag to the inherited value. 17 unit tests.
- Frontend: Location Master rebuilt in the Material Master pattern (header, omni search, lens, Table / Hierarchy / Cards,
  readiness chips, pager) and a full-page detail with tabs shown by location type, capability and saved state:
  General, Organization, Inventory configuration, Product stock levels, Goods Issue and cost center, User access.
- No data was reset or deleted. Existing posting logic, Goods Issue mappings, tenant routing and Material Master are untouched.

## Pending (not implemented yet)

LM.4 store, receiving and issue configuration; effective-dated approved stock levels and AI stock recommendations;
Goods Issue rule engine with priorities and legacy migration / rollback; procurement and replenishment configuration;
recipe, menu engineering, production tabs; location roles and permission matrix; alerts; AI agent policy and health
assessment; ERP mapping tab; Tenant / Property level inheritance beyond the parent chain; versioning and audit history tab;
SILA Store mobile integration; full regression run.

Known limitations: effective dates cannot be cleared once set (a null date means keep); development data has outlets
and properties that do not match, which the existing validation rejects on save.
