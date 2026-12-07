# Location Master 2.1: company code, plant, property, location hierarchy and defaulting

Extends Location Master 2.0 (see `README.md`). Hierarchy: Tenant, Company Code, Plant, Property, Operational Locations.

## What was delivered

Backend (`Buyer.Application/Features/Shared/SilaOrganizationService.cs`, `SilaOrganizationController.cs`)
- Migration `20261208010000_SilaLocationMaster21Organization` (idempotent, additive, auto-applied on API start). Adds tables
  `sila_plant` and `sila_location_lookup`, template/plant/user/origin columns on `inventory_location` and `buyer_property`.
  No rows are deleted or re-keyed. No SAP plant is created automatically.
- Plants: create, edit, activate, deactivate, history, assigned properties and locations, storage locations of a plant.
  Plant code is unique per tenant. Defaults (country, currency, timezone, address) come from the company code.
- 17 configurable location type templates (stored in the database, editable through the API; not hardcoded in the UI).
- Defaults engine (`locations/defaults`) for category, business unit, timezone (from the company-code country, never the
  currency), generated address and description, each with an origin: DEFAULT, INHERITED or MANUAL. Existing values
  without a recorded origin count as MANUAL and are never overwritten.
- Location Manager and Contact Person are linked to User Master users. A contact person receives no permissions.
- Impact assessment before a location type, property, company code or plant change; changes that would break
  stock, transfers or children are blocked.
- Remediation report of legacy data (`organization/remediation`). It reports gaps and invents no master data.
- All endpoints are tenant scoped; reads need `VIEW_SILA_INVENTORY`, writes `MANAGE_SILA_MASTER_DATA` or `MANAGE_SILA_LOCATION`.

Frontend (`Frontend/packages/remote-buyer`)
- Setup, Company Codes: new Plants tab (search, status filter, create, edit, view, activate/deactivate, assigned
  properties and locations, history).
- Location Master: new columns (code/name, type, category, business unit, company code, plant, parent property, storage
  location, manager) and filters (company code, plant, property, type, category, business unit, manager, capability,
  active status); new Organization view (Company Code, Plant, Property, Locations) with "Add sublocation" on property nodes.
- Location create/edit: Location Type first (drives defaults and visible fields), parent Property with read-only derived
  Property ID, company code, plant, country and timezone, storage location from the plant, category and business unit
  with "+ Add", manager and contact lookups with "Same as Location Manager", generated address and description with
  Regenerate, origin badges with reset to default, configuration assistant (deterministic recommendations, reviewed before
  applying). All LM 2.0 tabs are kept.
- New property / property detail: company code and plant (limited to the company code), defaults, and a Sublocations tab
  (create, assign existing, activate/deactivate, search, filter by type and capability). Uses the existing property service,
  so properties appear in every Property dropdown.

## API changes (all additive)

| Method and path | Purpose |
| --- | --- |
| `GET/PUT /sila/location-types[/{code}]` | Type templates |
| `GET/POST /sila/location-lookups/{kind}` | Categories and business units (duplicates rejected) |
| `GET /sila/plants`, `POST /sila/company-codes/{id}/plants`, `PUT /sila/plants/{id}` | Plants |
| `POST /sila/plants/{id}/activate`, `/deactivate`, `GET .../history`, `.../storage-locations` | Plant lifecycle |
| `GET /sila/locations/defaults`, `GET /sila/location-users` | Defaulting and User Master lookup |
| `GET /sila/organization/impact`, `/remediation`, `GET /sila/location-types/{code}/recommendations` | Change control, report, assistant |
| `POST /sila/locations/{id}/activate` | Reactivate a deactivated location (checks property, plant and parent are active) |

Existing location and property DTOs gained optional fields only. Existing clients keep working.

## Rollback

1. Deploy the previous API and frontend build (fields are ignored by old code).
2. Optional schema rollback: run the migration `Down` (drops `sila_plant`, `sila_location_lookup` and the added columns).
   This removes only LM 2.1 data. Existing company codes, properties, locations, balances and ERP mappings are untouched.

## Tests

- Backend: `dotnet test --filter "SilaLocationMaster21|SilaLocationMaster2Tests"` (39 passing; 22 new).
- Frontend: `npx --yes tsx src/components/silaMe/inventory/silaLocationMaster21.test.ts` and the existing `silaLocationMaster2.test.ts`.
- Live on UAT: plant create/edit/deactivate, type templates, defaults, impact, remediation, location create with a template,
  deactivate then activate of a location. Browser screenshots of the list, Organization view, new location and new property pages.
- Not run: the full backend and frontend regression suite. 15 backend tests that fail in this environment fail without these changes too.

## Pending or not covered

- Assigning an existing plant between company codes and SILA-managed storage location creation.
- Property-level capability configuration and full integration of every LM 2.0 tab into the property page.
- AI assistant beyond deterministic recommendations; type-change approval workflow and data migration on type change.
- Contact mobile, telephone and designation (Identity does not expose them).
- SILA Store mobile integration and mobile regression.
- The locations list endpoint is capped at 200 rows, so very large tenants see a partial list in Table and Organization views.
- Development data has many locations without a valid property; they appear in the remediation report as errors.
