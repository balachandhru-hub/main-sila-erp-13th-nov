import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Plus, Save, Undo2 } from "lucide-react";
import { EmptyState, toastService } from "@vosox/shared-ui";
import { createProperty, updateProperty, type Property, type PropertyWrite } from "../../../api/propertyApi";
import {
  deactivateLocation,
  getLocationConfigurations,
  updateLocation,
  type SilaLocation,
  type SilaLocationConfiguration,
} from "../../../api/silaMe/silaInventoryApi";
import {
  activateLocation,
  createLocationLookup,
  getLocationLookups,
  getLocationTypes,
  getLocationUsersByIds,
  getOrganizationDefaults,
  getOrganizationImpact,
  getPlants,
  type SilaLocationLookup,
  type SilaLocationTypeTemplate,
  type SilaOrganizationDefaults,
  type SilaOrganizationImpact,
  type SilaPlant,
  type SilaUserLookup,
} from "../../../api/silaMe/silaOrganizationApi";
import { CAP, CAPABILITY_LABELS } from "./silaLocationTabs";
import SilaUserLookupField from "./SilaUserLookupField";
import { AddLookupDialog, ImpactDialog } from "./SilaOrgDialogs";
import {
  ORIGIN_LABELS,
  applyOrganizationDefaults,
  contactDetailsOf,
  effectiveOrigin,
  locationToWrite,
  markManual,
  normalizeOrigins,
  slugCode,
  timeZones,
  userPayload,
} from "./silaOrganizationModel";
import { distinctValues } from "./silaOrganizationTree";
import "../silaMeTheme.css";
import "./SilaInventory.css";
import "./SilaInventoryCommandCenter.css";

interface SilaPropertyDetailProps {
  /** null creates a property. */
  property: Property | null;
  properties: Property[];
  locations: SilaLocation[];
  canManage: boolean;
  initialTab?: "general" | "sublocations";
  onBack: () => void;
  /** The property or one of its locations changed: the page reloads. */
  onChanged: () => void;
  onCreateSublocation: (property: Property) => void;
  onOpenLocation: (location: SilaLocation) => void;
}

interface PropertyForm {
  companyCodeId: string;
  plantId: string;
  propertyName: string;
  locationCategory: string;
  businessUnit: string;
  timeZone: string;
  address: string;
  description: string;
  managerUserId: string | null;
  managerUserType: string | null;
  contactUserId: string | null;
  contactUserType: string | null;
  fieldOrigins: Record<string, string>;
}

const toForm = (property: Property | null, plants: SilaPlant[]): PropertyForm => ({
  companyCodeId: property?.companyCodeId ?? plants.find((plant) => plant.id === property?.plantId)?.companyCodeId ?? "",
  plantId: property?.plantId ?? "",
  propertyName: property?.propertyName ?? "",
  locationCategory: property?.locationCategory ?? "",
  businessUnit: property?.businessUnit ?? "",
  timeZone: property?.timeZone ?? "",
  address: property?.address ?? "",
  description: property?.description ?? "",
  managerUserId: property?.managerUserId ?? null,
  managerUserType: property?.managerUserType ?? null,
  contactUserId: property?.contactUserId ?? null,
  contactUserType: property?.contactUserType ?? null,
  fieldOrigins: property?.fieldOrigins ?? {},
});

type ManualField = "locationCategory" | "businessUnit" | "timeZone" | "address" | "description";

/**
 * A property inside Location Master. It reuses the existing property service: the property belongs to a company code and
 * a plant of that company code, and its Sublocations tab lists, creates and assigns the locations of the property.
 */
const SilaPropertyDetail: React.FC<SilaPropertyDetailProps> = ({
  property, properties, locations, canManage, initialTab = "general", onBack, onChanged, onCreateSublocation, onOpenLocation,
}) => {
  const saved = property !== null;
  const [tab, setTab] = useState<"general" | "sublocations">(initialTab);
  const [plants, setPlants] = useState<SilaPlant[]>([]);
  const [form, setForm] = useState<PropertyForm>(() => toForm(property, []));
  const [categories, setCategories] = useState<SilaLocationLookup[]>([]);
  const [units, setUnits] = useState<SilaLocationLookup[]>([]);
  const [defaults, setDefaults] = useState<SilaOrganizationDefaults | null>(null);
  const [manager, setManager] = useState<SilaUserLookup | null>(null);
  const [contact, setContact] = useState<SilaUserLookup | null>(null);
  const [addLookup, setAddLookup] = useState<"category" | "business-unit" | null>(null);
  const [impact, setImpact] = useState<SilaOrganizationImpact | null>(null);
  const [pendingSave, setPendingSave] = useState(false);
  const [saving, setSaving] = useState(false);
  const touched = useRef(false);
  const zones = useMemo(() => timeZones(), []);
  const origins = useMemo(() => normalizeOrigins(form.fieldOrigins), [form.fieldOrigins]);
  const readOnly = !canManage;
  const hasLocations = (property?.locationCount ?? locations.filter((row) => row.propertyId === property?.id).length) > 0;

  useEffect(() => {
    let cancelled = false;
    Promise.all([getPlants({ status: "ACTIVE" }), getLocationLookups("category"), getLocationLookups("business-unit")])
      .then(([plantRows, cats, bus]) => {
        if (cancelled) return;
        setPlants(plantRows);
        setCategories(cats);
        setUnits(bus);
        setForm((existing) => (existing.companyCodeId || !property?.plantId ? existing : { ...existing, companyCodeId: plantRows.find((plant) => plant.id === property.plantId)?.companyCodeId ?? "" }));
      })
      .catch((err: unknown) => toastService.error(err instanceof Error ? err.message : "Could not load the plants."));
    return () => { cancelled = true; };
  }, [property]);

  useEffect(() => {
    const ids = [property?.managerUserId, property?.contactUserId].filter((id): id is string => !!id);
    if (ids.length === 0) return;
    getLocationUsersByIds(ids)
      .then((rows) => {
        setManager(rows.find((row) => row.userId === property?.managerUserId) ?? null);
        setContact(rows.find((row) => row.userId === property?.contactUserId) ?? null);
      })
      .catch(() => undefined);
  }, [property?.managerUserId, property?.contactUserId]);

  const companies = useMemo(() => {
    const seen = new Map<string, string>();
    plants.forEach((plant) => seen.set(plant.companyCodeId, plant.companyCode));
    if (property?.companyCodeId && !seen.has(property.companyCodeId)) seen.set(property.companyCodeId, property.companyCode);
    return Array.from(seen.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [plants, property]);
  const companyPlants = plants.filter((plant) => plant.companyCodeId === form.companyCodeId);
  const plant = plants.find((row) => row.id === form.plantId) ?? null;

  const refreshDefaults = useCallback(async (next: PropertyForm, apply: boolean) => {
    if (!next.companyCodeId || !next.plantId) return;
    try {
      const result = await getOrganizationDefaults({ locationTypeCode: "PROPERTY", companyCodeId: next.companyCodeId, plantId: next.plantId, propertyId: property?.id, locationName: next.propertyName });
      setDefaults(result);
      if (apply) setForm((current) => applyOrganizationDefaults(current, result));
    } catch {
      setDefaults(null);
    }
  }, [property?.id]);

  useEffect(() => {
    if (!form.companyCodeId || !form.plantId) return undefined;
    const handle = window.setTimeout(() => { void refreshDefaults(form, !saved || touched.current); }, 350);
    return () => window.clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.companyCodeId, form.plantId, form.propertyName, saved]);

  const setManual = (field: ManualField, value: string) => {
    touched.current = true;
    setForm((current) => ({ ...current, [field]: value, fieldOrigins: markManual(normalizeOrigins(current.fieldOrigins), field, value) }));
  };

  const resetToDefault = async (field: ManualField) => {
    const cleared: PropertyForm = { ...form, [field]: "", fieldOrigins: markManual(origins, field, "") };
    setForm(cleared);
    await refreshDefaults(cleared, true);
  };

  const changeCompany = (companyCodeId: string) => {
    touched.current = true;
    const options = plants.filter((row) => row.companyCodeId === companyCodeId);
    setForm((current) => ({ ...current, companyCodeId, plantId: options.length === 1 ? options[0].id : "" }));
  };

  const changePlant = (plantId: string) => {
    touched.current = true;
    setForm((current) => ({ ...current, plantId }));
  };

  const selectManager = (user: SilaUserLookup | null) => {
    touched.current = true;
    setManager(user);
    setForm((current) => ({ ...current, managerUserId: user?.userId ?? null, managerUserType: user?.userType ?? null }));
  };

  const selectContact = (user: SilaUserLookup | null) => {
    touched.current = true;
    setContact(user);
    setForm((current) => ({ ...current, contactUserId: user?.userId ?? null, contactUserType: user?.userType ?? null }));
  };

  const addLookupValue = async (name: string) => {
    if (!addLookup) return;
    await createLocationLookup(addLookup, { code: slugCode(name), name });
    if (addLookup === "category") {
      setCategories(await getLocationLookups("category"));
      setManual("locationCategory", name);
    } else {
      setUnits(await getLocationLookups("business-unit"));
      setManual("businessUnit", name);
    }
    setAddLookup(null);
  };

  const dirty = JSON.stringify(form) !== JSON.stringify(toForm(property, plants));

  const persist = async () => {
    if (!plant) return;
    const manager$ = userPayload(manager, property?.managerUserId);
    const contact$ = userPayload(contact, property?.contactUserId);
    const request: PropertyWrite = {
      companyCode: plant.companyCode,
      plantCode: plant.plantCode,
      propertyName: form.propertyName.trim(),
      masterApprovalFlowId: property?.masterApprovalFlowId ?? null,
      plantId: plant.id,
      country: defaults?.country ?? property?.country ?? plant.country ?? null,
      timeZone: form.timeZone.trim(),
      address: form.address.trim(),
      description: form.description.trim(),
      locationCategory: form.locationCategory.trim(),
      businessUnit: form.businessUnit.trim(),
      managerUserId: manager$.id,
      managerUserType: manager$.type,
      contactUserId: contact$.id,
      contactUserType: contact$.type,
      fieldOrigins: { ...origins },
    };
    setSaving(true);
    try {
      if (property) await updateProperty(property.id, request);
      else await createProperty(request);
      toastService.success(property ? "Property saved." : "Property created.");
      onChanged();
      if (!property) onBack();
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Could not save the property.");
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    if (!form.propertyName.trim()) return toastService.error("Enter the property name.");
    if (!form.companyCodeId) return toastService.error("Select the company code.");
    if (!form.plantId) return toastService.error("Select the plant of the company code.");
    if (property && property.plantId !== form.plantId) {
      try {
        const result = await getOrganizationImpact({ subject: "PROPERTY", propertyId: property.id, plantId: form.plantId });
        if (result.blocked) {
          setImpact(result);
          return undefined;
        }
        if (result.items.length > 0) {
          setImpact(result);
          setPendingSave(true);
          return undefined;
        }
      } catch (err: unknown) {
        return toastService.error(err instanceof Error ? err.message : "Could not assess the impact.");
      }
    }
    await persist();
    return undefined;
  };

  const generalDisabled = readOnly || saving;

  return (
    <div className="sila-me sinv-page lic-page lic-mm lic-lm" data-testid="property-detail">
      <header className="lic-header">
        <div className="lic-brand">
          <button type="button" className="lic-icon-btn" onClick={onBack} aria-label="Back to locations" title="Back to locations">
            <ArrowLeft size={16} aria-hidden />
          </button>
          <div>
            <p className="lic-eyebrow">Location Master · Property</p>
            <h1>{property ? property.propertyName : "New property"}</h1>
          </div>
        </div>
        <div className="lic-header__right">
          {property && <span className="lic-pill lic-pill--green">{property.companyCode} / {property.plantCode}</span>}
        </div>
      </header>

      <nav className="lic-card lic-lm-tabs" role="tablist" aria-label="Property sections">
        <button type="button" role="tab" aria-selected={tab === "general"} className={tab === "general" ? "is-on" : ""} onClick={() => setTab("general")}>General</button>
        {saved && <button type="button" role="tab" aria-selected={tab === "sublocations"} className={tab === "sublocations" ? "is-on" : ""} onClick={() => setTab("sublocations")}>Sublocations</button>}
      </nav>

      {tab === "general" && (
        <>
          <section className="lic-card lic-lm-panel" role="tabpanel">
            <div className="lic-lm-grid">
              <div className="lic-lm-field">
                <label htmlFor="pr-type">Location type</label>
                <input id="pr-type" value="Property" readOnly />
                <small>A property sits under a company code and a plant.</small>
              </div>
              <div className="lic-lm-field">
                <label htmlFor="pr-company">Company code <span className="lic-lm-required">*</span></label>
                <select id="pr-company" value={form.companyCodeId} disabled={generalDisabled || (saved && hasLocations)} onChange={(event) => changeCompany(event.target.value)}>
                  <option value="">Select a company code</option>
                  {companies.map(([id, code]) => <option key={id} value={id}>{code}</option>)}
                </select>
                {saved && hasLocations && <small>The property has locations; move them before changing the company code or plant.</small>}
              </div>
              <div className="lic-lm-field">
                <label htmlFor="pr-plant">Plant code <span className="lic-lm-required">*</span></label>
                <select id="pr-plant" value={form.plantId} disabled={generalDisabled || !form.companyCodeId || (saved && hasLocations)} onChange={(event) => changePlant(event.target.value)}>
                  <option value="">{form.companyCodeId ? "Select a plant" : "Select a company code first"}</option>
                  {companyPlants.map((row) => <option key={row.id} value={row.id}>{row.plantCode} · {row.plantName}</option>)}
                  {form.plantId && !companyPlants.some((row) => row.id === form.plantId) && <option value={form.plantId}>{property?.plantCode}</option>}
                </select>
                {form.companyCodeId && companyPlants.length === 0 && <small>This company code has no active plant. Add one under Company Codes, Plants.</small>}
              </div>
              <div className="lic-lm-field">
                <label htmlFor="pr-name">Property name <span className="lic-lm-required">*</span></label>
                <input id="pr-name" maxLength={200} value={form.propertyName} readOnly={generalDisabled} onChange={(event) => { touched.current = true; setForm((current) => ({ ...current, propertyName: event.target.value })); }} />
              </div>
              <div className="lic-lm-derived" aria-label="Derived from the plant">
                <span><em>Country</em>{defaults?.country ?? property?.country ?? plant?.country ?? "—"}</span>
                <span><em>Currency</em>{defaults?.currency ?? plant?.currency ?? "—"}</span>
                <span><em>Plant name</em>{plant?.plantName ?? property?.plantName ?? "—"}</span>
              </div>
              {defaults?.warnings.map((warning) => <p key={warning} className="lic-lm-note" role="status">{warning}</p>)}
              <div className="lic-lm-field">
                <label htmlFor="pr-category">
                  Location category
                  {effectiveOrigin(origins, "locationCategory", form.locationCategory) && (
                    <span className={`lic-lm-origin lic-lm-origin--${effectiveOrigin(origins, "locationCategory", form.locationCategory)}`}>
                      {ORIGIN_LABELS[effectiveOrigin(origins, "locationCategory", form.locationCategory) as "DEFAULT"]}
                      {effectiveOrigin(origins, "locationCategory", form.locationCategory) === "MANUAL" && <button type="button" onClick={(event) => { event.preventDefault(); void resetToDefault("locationCategory"); }}>Reset to default</button>}
                    </span>
                  )}
                </label>
                <div className="lic-lm-inline">
                  <select id="pr-category" value={form.locationCategory} disabled={generalDisabled} onChange={(event) => setManual("locationCategory", event.target.value)}>
                    <option value="">Select a category</option>
                    {[...categories.map((row) => row.name), ...(form.locationCategory && !categories.some((row) => row.name === form.locationCategory) ? [form.locationCategory] : [])]
                      .map((name) => <option key={name} value={name}>{name}</option>)}
                  </select>
                  {!generalDisabled && <button type="button" className="lic-lm-link" onClick={() => setAddLookup("category")}>+ Add New Category</button>}
                </div>
              </div>
              <div className="lic-lm-field">
                <label htmlFor="pr-bu">
                  Business unit
                  {effectiveOrigin(origins, "businessUnit", form.businessUnit) && (
                    <span className={`lic-lm-origin lic-lm-origin--${effectiveOrigin(origins, "businessUnit", form.businessUnit)}`}>
                      {ORIGIN_LABELS[effectiveOrigin(origins, "businessUnit", form.businessUnit) as "DEFAULT"]}
                      {effectiveOrigin(origins, "businessUnit", form.businessUnit) === "MANUAL" && <button type="button" onClick={(event) => { event.preventDefault(); void resetToDefault("businessUnit"); }}>Reset to default</button>}
                    </span>
                  )}
                </label>
                <div className="lic-lm-inline">
                  <select id="pr-bu" value={form.businessUnit} disabled={generalDisabled} onChange={(event) => setManual("businessUnit", event.target.value)}>
                    <option value="">Select a business unit</option>
                    {[...units.map((row) => row.name), ...(form.businessUnit && !units.some((row) => row.name === form.businessUnit) ? [form.businessUnit] : [])]
                      .map((name) => <option key={name} value={name}>{name}</option>)}
                  </select>
                  {!generalDisabled && <button type="button" className="lic-lm-link" onClick={() => setAddLookup("business-unit")}>+ Add</button>}
                </div>
                {defaults && defaults.businessUnit.value && !defaults.businessUnitExists && <small>"{defaults.businessUnit.value}" does not exist yet. Add it as a business unit?</small>}
              </div>
              <div className="lic-lm-field">
                <label htmlFor="pr-tz">
                  Time zone
                  {effectiveOrigin(origins, "timeZone", form.timeZone) && (
                    <span className={`lic-lm-origin lic-lm-origin--${effectiveOrigin(origins, "timeZone", form.timeZone)}`}>
                      {ORIGIN_LABELS[effectiveOrigin(origins, "timeZone", form.timeZone) as "DEFAULT"]}
                      {effectiveOrigin(origins, "timeZone", form.timeZone) === "MANUAL" && <button type="button" onClick={(event) => { event.preventDefault(); void resetToDefault("timeZone"); }}>Reset to default</button>}
                    </span>
                  )}
                </label>
                <input id="pr-tz" list="pr-tz-list" value={form.timeZone} readOnly={generalDisabled} maxLength={80} onChange={(event) => setManual("timeZone", event.target.value)} />
                <datalist id="pr-tz-list">{zones.map((zone) => <option key={zone} value={zone} />)}</datalist>
                <small>From the country of the company code, never from the currency.</small>
              </div>
              <div className="lic-lm-field">
                <label htmlFor="pr-manager">Location manager</label>
                <SilaUserLookupField id="pr-manager" user={manager} disabled={generalDisabled} onSelect={selectManager} />
              </div>
              <div className="lic-lm-field">
                <label htmlFor="pr-contact">Contact person</label>
                <div className="lic-lm-inline">
                  <SilaUserLookupField id="pr-contact" user={contact} disabled={generalDisabled} onSelect={selectContact} />
                  {!generalDisabled && <button type="button" className="lic-lm-link" disabled={!manager} onClick={() => selectContact(manager)}>Same as Location Manager</button>}
                </div>
                <small>{contact ? contactDetailsOf(contact) : "Read from the User Master. A contact person receives no permissions."}</small>
              </div>
              <div className="lic-lm-field lic-lm-field--wide">
                <label htmlFor="pr-address">
                  Generated address
                  {effectiveOrigin(origins, "address", form.address) && (
                    <span className={`lic-lm-origin lic-lm-origin--${effectiveOrigin(origins, "address", form.address)}`}>
                      {ORIGIN_LABELS[effectiveOrigin(origins, "address", form.address) as "DEFAULT"]}
                    </span>
                  )}
                </label>
                <div className="lic-lm-inline">
                  <input id="pr-address" value={form.address} readOnly={generalDisabled} maxLength={300} onChange={(event) => setManual("address", event.target.value)} />
                  {!generalDisabled && (
                    <button type="button" className="lic-lm-link" onClick={() => {
                      if (effectiveOrigin(origins, "address", form.address) === "MANUAL" && !window.confirm("Replace the value you entered with the generated one?")) return;
                      void resetToDefault("address");
                    }}>Regenerate</button>
                  )}
                </div>
              </div>
              <div className="lic-lm-field lic-lm-field--wide">
                <label htmlFor="pr-description">
                  Description
                  {effectiveOrigin(origins, "description", form.description) && (
                    <span className={`lic-lm-origin lic-lm-origin--${effectiveOrigin(origins, "description", form.description)}`}>
                      {ORIGIN_LABELS[effectiveOrigin(origins, "description", form.description) as "DEFAULT"]}
                    </span>
                  )}
                </label>
                <div className="lic-lm-inline">
                  <textarea id="pr-description" rows={2} maxLength={500} value={form.description} readOnly={generalDisabled} onChange={(event) => setManual("description", event.target.value)} />
                  {!generalDisabled && (
                    <button type="button" className="lic-lm-link" onClick={() => {
                      if (effectiveOrigin(origins, "description", form.description) === "MANUAL" && !window.confirm("Replace the value you entered with the generated one?")) return;
                      void resetToDefault("description");
                    }}>Regenerate</button>
                  )}
                </div>
              </div>
            </div>
          </section>
          {canManage && (
            <footer className="lic-card lic-lm-actions">
              <span className="lic-lm-actions__state">{dirty ? "Unsaved changes" : saved ? "All changes saved" : "Fill in the required fields"}</span>
              <button type="button" className="lic-btn lic-btn--ghost" onClick={saved ? () => { setForm(toForm(property, plants)); touched.current = false; } : onBack} disabled={saving}>
                <Undo2 size={15} aria-hidden /> {saved ? "Cancel changes" : "Cancel"}
              </button>
              <button type="button" className="lic-btn lic-btn--primary" onClick={handleSave} disabled={saving || (saved && !dirty)}>
                <Save size={15} aria-hidden /> {saving ? "Saving..." : saved ? "Save" : "Create property"}
              </button>
            </footer>
          )}
        </>
      )}

      {tab === "sublocations" && property && (
        <SublocationsTab
          property={property}
          properties={properties}
          locations={locations}
          canManage={canManage}
          onChanged={onChanged}
          onCreate={() => onCreateSublocation(property)}
          onOpen={onOpenLocation}
        />
      )}

      {addLookup && (
        <AddLookupDialog
          heading={addLookup === "category" ? "Add new category" : "Add business unit"}
          label={addLookup === "category" ? "Category" : "Business unit"}
          existing={(addLookup === "category" ? categories : units).map((row) => row.name)}
          onCancel={() => setAddLookup(null)}
          onSave={addLookupValue}
        />
      )}
      {impact && (
        <ImpactDialog
          heading="Change plant of the property"
          impact={impact}
          confirmText="Change plant"
          onCancel={() => { setImpact(null); setPendingSave(false); }}
          onConfirm={() => { setImpact(null); if (pendingSave) { setPendingSave(false); void persist(); } }}
        />
      )}
    </div>
  );
};

interface SublocationsTabProps {
  property: Property;
  properties: Property[];
  locations: SilaLocation[];
  canManage: boolean;
  onChanged: () => void;
  onCreate: () => void;
  onOpen: (location: SilaLocation) => void;
}

const SublocationsTab: React.FC<SublocationsTabProps> = ({ property, properties, locations, canManage, onChanged, onCreate, onOpen }) => {
  const [templates, setTemplates] = useState<SilaLocationTypeTemplate[]>([]);
  const [configurations, setConfigurations] = useState<Map<string, SilaLocationConfiguration>>(new Map());
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [capabilityFilter, setCapabilityFilter] = useState("");
  const [status, setStatus] = useState<"ACTIVE" | "INACTIVE" | "ALL">("ACTIVE");
  const [busy, setBusy] = useState<string | null>(null);
  const [assigning, setAssigning] = useState(false);
  const [assignId, setAssignId] = useState("");

  useEffect(() => {
    getLocationTypes().then(setTemplates).catch(() => setTemplates([]));
    getLocationConfigurations("ALL").then((rows) => setConfigurations(new Map(rows.map((row) => [row.locationId, row])))).catch(() => undefined);
  }, [locations]);

  const typeName = (location: SilaLocation) => templates.find((row) => row.code === location.locationTypeCode)?.name ?? (location.locationType === "VENUE" ? "Venue" : location.locationType);
  const mine = locations.filter((row) => row.propertyId === property.id);
  const term = search.trim().toLowerCase();
  const shown = mine.filter((row) => {
    if (status !== "ALL" && (row.status ?? "ACTIVE") !== status) return false;
    if (typeFilter && (row.locationTypeCode || row.locationType) !== typeFilter) return false;
    if (capabilityFilter && !configurations.get(row.id)?.capabilities.some((cap) => cap.key === capabilityFilter && cap.enabled)) return false;
    return !term || [row.locationCode, row.locationName, row.locationCategory, row.businessUnit].some((value) => (value ?? "").toLowerCase().includes(term));
  });
  const typeOptions = distinctValues(mine.map((row) => row.locationTypeCode || row.locationType));
  const eligible = locations.filter((row) => {
    if (row.propertyId === property.id || row.status === "INACTIVE" || row.locationType !== "STORE" || row.parentLocationId) return false;
    if (locations.some((other) => other.parentLocationId === row.id)) return false;
    const other = properties.find((candidate) => candidate.id === row.propertyId);
    return !property.plantId || !other || other.plantId === property.plantId;
  });

  const toggle = async (location: SilaLocation) => {
    setBusy(location.id);
    try {
      if (location.status === "INACTIVE") await activateLocation(location.id);
      else await deactivateLocation(location.id);
      toastService.success(`${location.locationName} ${location.status === "INACTIVE" ? "activated" : "deactivated"}.`);
      onChanged();
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Could not change the location.");
    } finally {
      setBusy(null);
    }
  };

  const assign = async () => {
    const location = locations.find((row) => row.id === assignId);
    if (!location) return toastService.error("Select a location to assign.");
    setBusy(location.id);
    try {
      await updateLocation(location.id, locationToWrite(location, property.id));
      toastService.success(`${location.locationName} is now a sublocation of ${property.propertyName}.`);
      setAssigning(false);
      setAssignId("");
      onChanged();
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Could not assign the location.");
    } finally {
      setBusy(null);
    }
    return undefined;
  };

  return (
    <section className="lic-card lic-lm-panel" role="tabpanel" data-testid="property-sublocations">
      <div className="lic-lm-toolbar">
        <div>
          <h2 className="lic-lm-h">Sublocations</h2>
          <p className="lic-lm-sub">Locations of {property.propertyName}. A new sublocation takes the company code, plant, country and timezone of the property.</p>
        </div>
        {canManage && (
          <div className="lic-lm-inline">
            <button type="button" className="lic-btn lic-btn--ghost" onClick={() => setAssigning(true)}>Assign existing</button>
            <button type="button" className="lic-btn lic-btn--primary" onClick={onCreate}><Plus size={15} aria-hidden /> Create sublocation</button>
          </div>
        )}
      </div>
      <div className="lic-lm-facets-wide" style={{ margin: "0.75rem 0" }}>
        <input aria-label="Search sublocations" placeholder="Search code, name, category" value={search} onChange={(event) => setSearch(event.target.value)} style={{ minWidth: 220, padding: "0.4rem 0.65rem", border: "1px solid var(--lic-line)", borderRadius: "0.7rem" }} />
        <select aria-label="Filter by location type" value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
          <option value="">All types</option>
          {typeOptions.map((code) => <option key={code} value={code}>{templates.find((row) => row.code === code)?.name ?? code}</option>)}
        </select>
        <select aria-label="Filter by capability" value={capabilityFilter} onChange={(event) => setCapabilityFilter(event.target.value)}>
          <option value="">All capabilities</option>
          {[CAP.INVENTORY, CAP.RECEIVING, CAP.PROCUREMENT, CAP.GOODS_ISSUE, CAP.STOCK_TRANSFER, CAP.POS, CAP.RECIPE, CAP.PRODUCTION].map((key) => <option key={key} value={key}>{CAPABILITY_LABELS[key]?.label ?? key}</option>)}
        </select>
        <select aria-label="Filter by status" value={status} onChange={(event) => setStatus(event.target.value as typeof status)}>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
          <option value="ALL">All</option>
        </select>
      </div>
      {shown.length === 0 ? (
        <EmptyState title={mine.length === 0 ? "No sublocations yet" : "No sublocations match the filters"} description={mine.length === 0 ? "Create a sublocation or assign an existing location." : undefined} />
      ) : (
        <div className="lic-ledger lic-mm__ledger">
          <table>
            <thead>
              <tr><th>Location</th><th>Type</th><th>Category</th><th>Capabilities</th><th>Status</th><th className="is-num">Actions</th></tr>
            </thead>
            <tbody>
              {shown.map((row) => {
                const enabled = configurations.get(row.id)?.capabilities.filter((cap) => cap.enabled).slice(0, 4) ?? [];
                return (
                  <tr key={row.id}>
                    <td><strong>{row.locationName}</strong><small className="lic-mono"> {row.locationCode}</small></td>
                    <td>{typeName(row)}</td>
                    <td>{row.locationCategory || "—"}</td>
                    <td>{enabled.map((cap) => <span key={cap.key} className="lic-lm-chip">{CAPABILITY_LABELS[cap.key]?.label ?? cap.key}</span>)}</td>
                    <td><span className={`lic-pill lic-pill--${row.status === "INACTIVE" ? "amber" : "green"}`}>{row.status === "INACTIVE" ? "Inactive" : "Active"}</span></td>
                    <td className="is-num">
                      <span className="lic-mm-actions">
                        <button type="button" className="lic-lm-link" onClick={() => onOpen(row)}>{canManage ? "Edit" : "View"}</button>
                        {canManage && (
                          <button type="button" className="lic-lm-link" disabled={busy === row.id} onClick={() => toggle(row)}>{row.status === "INACTIVE" ? "Activate" : "Deactivate"}</button>
                        )}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {assigning && (
        <div className="lic-lm-modal" role="dialog" aria-modal="true" aria-label="Assign existing location">
          <div className="lic-lm-modal__box">
            <h3>Assign an existing location</h3>
            <p className="lic-lm-sub">Stores without a parent or children in another property of the same plant. The location keeps its code, balances and mappings.</p>
            <div className="lic-lm-field">
              <label htmlFor="pr-assign">Location</label>
              <select id="pr-assign" value={assignId} onChange={(event) => setAssignId(event.target.value)}>
                <option value="">Select a location</option>
                {eligible.map((row) => <option key={row.id} value={row.id}>{row.locationName} ({row.locationCode}) — {row.propertyName}</option>)}
              </select>
              {eligible.length === 0 && <small>No location can be assigned.</small>}
            </div>
            <div className="lic-lm-modal__actions">
              <button type="button" className="lic-btn lic-btn--ghost" onClick={() => setAssigning(false)} disabled={busy !== null}>Cancel</button>
              <button type="button" className="lic-btn lic-btn--primary" onClick={assign} disabled={busy !== null || !assignId}>Assign</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

export default SilaPropertyDetail;
