import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Check, CircleAlert, Save, Undo2, Users, Warehouse } from "lucide-react";
import { EmptyState, Loader, toastService } from "@vosox/shared-ui";
import type { Outlet } from "../../../api/outletApi";
import type { Property } from "../../../api/propertyApi";
import {
  SILA_STORE_CATEGORIES,
  createLocation,
  getLocationCostCenterPreview,
  getLocationMaterials,
  getLocationUsers,
  silaLabel,
  updateLocation,
  type SilaLocation,
  type SilaLocationConfiguration,
  type SilaLocationCostCenterPreview,
  type SilaLocationMaterial,
  type SilaLocationUser,
  type SilaLocationWrite,
} from "../../../api/silaMe/silaInventoryApi";
import { getGoodsIssueCostCenters, type SilaGoodsIssueCostCenter } from "../../../api/silaMe/silaGoodsIssueCostCenterApi";
import {
  createLocationLookup,
  createPlantStorageLocation,
  getLocationLookups,
  getLocationTypes,
  getLocationUsersByIds,
  getOrganizationDefaults,
  getOrganizationImpact,
  getPlantStorageLocations,
  type SilaFieldOrigin,
  type SilaLocationLookup,
  type SilaLocationTypeTemplate,
  type SilaOrganizationDefaults,
  type SilaOrganizationImpact,
  type SilaUserLookup,
} from "../../../api/silaMe/silaOrganizationApi";
import SilaSearchableSelect, { silaLocationOptions } from "../SilaSearchableSelect";
import SilaLocationAssistant from "./SilaLocationAssistant";
import SilaUserLookupField from "./SilaUserLookupField";
import { AddLookupDialog, ImpactDialog } from "./SilaOrgDialogs";
import {
  ORIGIN_LABELS,
  applyOrganizationDefaults,
  contactDetailsOf,
  effectiveOrigin,
  findTemplate,
  legacyTemplateCode,
  markManual,
  normalizeOrigins,
  operationalTemplates,
  slugCode,
  templatesForChange,
  timeZones,
  userPayload,
} from "./silaOrganizationModel";
import SilaLocationStockingDialog from "./SilaLocationStockingDialog";
import SilaLocationUsersDialog from "./SilaLocationUsersDialog";
import SilaLocationKitchenPolicyPanel from "./SilaLocationKitchenPolicyPanel";
import {
  CAP,
  CAPABILITY_LABELS,
  COST_CENTER_SOURCE_LABELS,
  visibleLocationTabs,
  type LocationTabId,
} from "./silaLocationTabs";
import { descendantIds, readinessLabel, readinessTone } from "./silaLocationFormat";

/** Capabilities that fall back to the parent location or a default when the location saves no value of its own. */
const INHERITABLE: Array<{ key: string; field: keyof SilaLocationWrite }> = [
  { key: CAP.RECEIVING, field: "receivingEnabled" },
  { key: CAP.PROCUREMENT, field: "procurementEnabled" },
  { key: CAP.GOODS_ISSUE, field: "goodsIssueEnabled" },
  { key: CAP.POS, field: "posEnabled" },
  { key: CAP.WASTE_MANAGEMENT, field: "wasteManagementEnabled" },
  { key: CAP.RECIPE, field: "recipeEnabled" },
  { key: CAP.MENU_ENGINEERING, field: "menuEngineeringEnabled" },
  { key: CAP.PRODUCTION, field: "productionEnabled" },
  { key: CAP.AI_INTELLIGENCE, field: "aiIntelligenceEnabled" },
];

type CapabilityChoice = "INHERIT" | "ON" | "OFF";

const MAX_ACCOUNT = 40;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

const dateInput = (value?: string | null): string => (value ? value.slice(0, 10) : "");

const toForm = (location: SilaLocation | null, propertyId: string, parentLocationId: string | null = null): SilaLocationWrite => ({
  propertyId: location?.propertyId ?? propertyId,
  locationTypeCode: location ? location.locationTypeCode ?? legacyTemplateCode(location.locationType, location.storeCategory) : null,
  managerUserId: location?.managerUserId ?? null,
  managerUserType: location?.managerUserType ?? null,
  contactUserId: location?.contactUserId ?? null,
  contactUserType: location?.contactUserType ?? null,
  physicalAddress: location?.physicalAddress ?? "",
  fieldOrigins: location?.fieldOrigins ?? {},
  locationCode: location?.locationCode ?? "",
  locationName: location?.locationName ?? "",
  locationType: location?.locationType ?? "STORE",
  outletId: location?.outletId ?? null,
  storeCategory: location?.storeCategory ?? "GENERAL",
  storageLocationCode: location?.storageLocationCode ?? "",
  transferEnabled: location?.transferEnabled ?? true,
  salesEnabled: location?.salesEnabled ?? false,
  parentLocationId: location?.parentLocationId ?? parentLocationId,
  glAccount: location?.glAccount ?? "",
  costCenter: location?.costCenter ?? "",
  profitCenter: location?.profitCenter ?? "",
  description: location?.description ?? "",
  inventoryEnabled: location?.inventoryEnabled ?? true,
  consumptionEnabled: location?.consumptionEnabled ?? true,
  shortName: location?.shortName ?? "",
  locationCategory: location?.locationCategory ?? "",
  businessUnit: location?.businessUnit ?? "",
  locationManager: location?.locationManager ?? "",
  contactPerson: location?.contactPerson ?? "",
  contactDetails: location?.contactDetails ?? "",
  address: location?.address ?? "",
  timeZone: location?.timeZone ?? "",
  operatingCalendar: location?.operatingCalendar ?? "",
  openingTime: location?.openingTime ?? "",
  closingTime: location?.closingTime ?? "",
  effectiveFrom: dateInput(location?.effectiveFrom) || null,
  effectiveTo: dateInput(location?.effectiveTo) || null,
  purchasingOrganization: location?.purchasingOrganization ?? "",
  purchasingGroup: location?.purchasingGroup ?? "",
  department: location?.department ?? "",
  controllingArea: location?.controllingArea ?? "",
  valuationArea: location?.valuationArea ?? "",
  defaultCurrency: location?.defaultCurrency ?? "",
});

const choicesOf = (configuration: SilaLocationConfiguration | null): Record<string, CapabilityChoice> => {
  const choices: Record<string, CapabilityChoice> = {};
  INHERITABLE.forEach(({ key }) => {
    const capability = configuration?.capabilities.find((row) => row.key === key);
    choices[key] = capability?.explicit ? (capability.enabled ? "ON" : "OFF") : "INHERIT";
  });
  return choices;
};

const trimmed = (value?: string | null): string | null => value?.trim() || null;
const trimmedOrClear = (value?: string | null): string => value?.trim() ?? "";

interface FieldProps {
  id: string;
  label: string;
  required?: boolean;
  wide?: boolean;
  children: React.ReactNode;
  hint?: string;
  /** Where the value came from: shown as a badge. */
  origin?: SilaFieldOrigin | null;
  onReset?: () => void;
}

const Field: React.FC<FieldProps> = ({ id, label, required, wide, children, hint, origin, onReset }) => (
  <div className={`lic-lm-field${wide ? " lic-lm-field--wide" : ""}`}>
    <label htmlFor={id}>
      {label}{required && <span className="lic-lm-required"> *</span>}
      {origin && (
        <span className={`lic-lm-origin lic-lm-origin--${origin}`} data-testid={`origin-${id}`}>
          {ORIGIN_LABELS[origin]}
          {origin === "MANUAL" && onReset && <button type="button" onClick={(event) => { event.preventDefault(); onReset(); }}>Reset to default</button>}
        </span>
      )}
    </label>
    {children}
    {hint && <small>{hint}</small>}
  </div>
);

interface SilaLocationDetailProps {
  /** null creates a new location. */
  location: SilaLocation | null;
  configuration: SilaLocationConfiguration | null;
  properties: Property[];
  outlets: Outlet[];
  locations: SilaLocation[];
  canManage: boolean;
  initialTab?: LocationTabId;
  /** A new location opens for this property (a sublocation created from a property). */
  defaultPropertyId?: string;
  defaultParentLocationId?: string | null;
  onBack: () => void;
  /** The location was created or saved: the list reloads. */
  onSaved: () => void;
}

/**
 * One location as a full page with the configuration tabs, in the Material Master look. The tabs follow the location
 * type and its capabilities; stock levels and user assignment reuse the existing, tested dialogs and save paths.
 */
const SilaLocationDetail: React.FC<SilaLocationDetailProps> = ({
  location, configuration: config, properties, outlets, locations, canManage, initialTab = "general",
  defaultPropertyId, defaultParentLocationId = null, onBack, onSaved,
}) => {
  const saved = location !== null;
  const startProperty = defaultPropertyId ?? properties[0]?.id ?? "";
  const [form, setForm] = useState<SilaLocationWrite>(() => toForm(location, startProperty, defaultParentLocationId));
  const [choices, setChoices] = useState<Record<string, CapabilityChoice>>(() => choicesOf(config));
  const [tab, setTab] = useState<LocationTabId>(initialTab);
  const [saving, setSaving] = useState(false);
  const [dialog, setDialog] = useState<"stocking" | "users" | null>(null);
  const [templates, setTemplates] = useState<SilaLocationTypeTemplate[]>([]);
  const [categories, setCategories] = useState<SilaLocationLookup[]>([]);
  const [units, setUnits] = useState<SilaLocationLookup[]>([]);
  const [defaults, setDefaults] = useState<SilaOrganizationDefaults | null>(null);
  const [storageOptions, setStorageOptions] = useState<string[]>([]);
  const [newStorageCode, setNewStorageCode] = useState<string | null>(null);
  const [addingStorage, setAddingStorage] = useState(false);
  const [manager, setManager] = useState<SilaUserLookup | null>(null);
  const [contact, setContact] = useState<SilaUserLookup | null>(null);
  const [addLookup, setAddLookup] = useState<"category" | "business-unit" | null>(null);
  const [typeImpact, setTypeImpact] = useState<{ code: string; impact: SilaOrganizationImpact } | null>(null);
  const touched = useRef(false);
  const origins = useMemo(() => normalizeOrigins(form.fieldOrigins), [form.fieldOrigins]);
  const template = findTemplate(templates, form.locationTypeCode);
  const zones = useMemo(() => timeZones(), []);

  const isVenue = form.locationType === "VENUE";
  const isOutlet = form.locationType === "OUTLET";
  const capabilities = config?.capabilities ?? [];
  const tabs = useMemo(() => visibleLocationTabs(form.locationType, capabilities, saved), [form.locationType, capabilities, saved]);
  const activeTab = tabs.some((row) => row.id === tab) ? tab : "general";

  const setField = <K extends keyof SilaLocationWrite>(field: K, value: SilaLocationWrite[K]) =>
    setForm((current) => ({ ...current, [field]: value }));

  const original = useMemo(() => JSON.stringify([toForm(location, startProperty, defaultParentLocationId), choicesOf(config)]), [location, config, startProperty, defaultParentLocationId]);
  const dirty = JSON.stringify([form, choices]) !== original;

  const propertyOutlets = outlets.filter((outlet) => outlet.propertyId === form.propertyId);
  const property = properties.find((row) => row.id === form.propertyId);
  const parentOptions = useMemo(() => {
    const blocked = location ? descendantIds(location.id, locations) : new Set<string>();
    if (location) blocked.add(location.id);
    return silaLocationOptions(
      locations.filter(
        (row) => row.propertyId === form.propertyId && row.status !== "INACTIVE" && !blocked.has(row.id),
      ),
    );
  }, [locations, location, form.propertyId]);

  const typeOptions = useMemo(
    () => (saved ? templatesForChange(templates, form.locationTypeCode, form.locationType) : operationalTemplates(templates)),
    [templates, saved, form.locationTypeCode, form.locationType],
  );

  const setManual = (field: "locationCategory" | "businessUnit" | "timeZone" | "address" | "description" | "storageLocationCode", value: string) => {
    touched.current = true;
    setForm((current) => ({ ...current, [field]: value, fieldOrigins: markManual(normalizeOrigins(current.fieldOrigins), field, value) }));
  };

  const applyTemplate = (code: string) => {
    const picked = findTemplate(templates, code);
    if (!picked) return;
    touched.current = true;
    setForm((current) => ({
      ...current,
      locationTypeCode: code,
      locationType: picked.baseType as SilaLocationWrite["locationType"],
      storeCategory: picked.baseType === "STORE" ? picked.defaultStoreCategory ?? current.storeCategory ?? "GENERAL" : null,
      outletId: picked.baseType === "OUTLET" ? current.outletId : null,
    }));
  };

  const changeTemplate = async (code: string) => {
    if (!code || code === form.locationTypeCode) return;
    if (!location) return applyTemplate(code);
    try {
      const impact = await getOrganizationImpact({ subject: "LOCATION_TYPE", locationId: location.id, newCode: code });
      setTypeImpact({ code, impact });
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Could not assess the change of location type.");
    }
    return undefined;
  };

  const changeProperty = (propertyId: string) => {
    touched.current = true;
    setForm((current) => ({ ...current, propertyId, outletId: null, parentLocationId: null, storageLocationCode: current.fieldOrigins?.storageLocationCode === "MANUAL" ? "" : current.storageLocationCode }));
  };

  const selectManager = (user: SilaUserLookup | null) => {
    touched.current = true;
    setManager(user);
    setForm((current) => ({ ...current, managerUserId: user?.userId ?? null, managerUserType: user?.userType ?? null, locationManager: user?.name ?? "" }));
  };

  const selectContact = (user: SilaUserLookup | null) => {
    touched.current = true;
    setContact(user);
    setForm((current) => ({
      ...current,
      contactUserId: user?.userId ?? null,
      contactUserType: user?.userType ?? null,
      contactPerson: user?.name ?? "",
      contactDetails: contactDetailsOf(user),
    }));
  };

  const applyCapability = (key: string) => {
    touched.current = true;
    if (key === CAP.INVENTORY) return setField("inventoryEnabled", true);
    if (key === CAP.STOCK_TRANSFER) return setField("transferEnabled", true);
    return setChoices((current) => ({ ...current, [key]: "ON" }));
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

  const refreshDefaults = useCallback(async (next: SilaLocationWrite, apply: boolean) => {
    if (!next.propertyId || !next.locationTypeCode) return;
    try {
      const result = await getOrganizationDefaults({
        locationTypeCode: next.locationTypeCode,
        propertyId: next.propertyId,
        locationName: next.locationName,
        storageLocationCode: next.storageLocationCode,
        contactUserId: next.contactUserId && next.contactUserId !== "00000000-0000-0000-0000-000000000000" ? next.contactUserId : undefined,
      });
      setDefaults(result);
      if (apply) setForm((current) => applyOrganizationDefaults(current, result));
    } catch {
      setDefaults(null);
    }
  }, []);

  const resetToDefault = async (field: "locationCategory" | "businessUnit" | "timeZone" | "address" | "description") => {
    const cleared: SilaLocationWrite = { ...form, [field]: "", fieldOrigins: markManual(origins, field, "") };
    setForm(cleared);
    await refreshDefaults(cleared, true);
  };

  const regenerate = async (field: "address" | "description") => {
    if (effectiveOrigin(origins, field, form[field]) === "MANUAL" && !window.confirm("Replace the value you entered with the generated one?")) return;
    await resetToDefault(field);
  };

  useEffect(() => {
    let cancelled = false;
    Promise.all([getLocationTypes(), getLocationLookups("category"), getLocationLookups("business-unit")])
      .then(([types, cats, bus]) => {
        if (cancelled) return;
        setTemplates(types);
        setCategories(cats);
        setUnits(bus);
      })
      .catch((err: unknown) => toastService.error(err instanceof Error ? err.message : "Could not load the location types."));
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (saved || form.locationTypeCode || templates.length === 0) return;
    const first = defaultParentLocationId ? "SUB_STORE" : "MAIN_STORE";
    const code = templates.some((row) => row.code === first) ? first : operationalTemplates(templates)[0]?.code;
    if (code) applyTemplate(code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [templates]);

  useEffect(() => {
    const ids = [location?.managerUserId, location?.contactUserId].filter((id): id is string => !!id);
    if (ids.length === 0) return;
    getLocationUsersByIds(ids)
      .then((rows) => {
        setManager(rows.find((row) => row.userId === location?.managerUserId) ?? null);
        setContact(rows.find((row) => row.userId === location?.contactUserId) ?? null);
      })
      .catch(() => undefined);
  }, [location?.managerUserId, location?.contactUserId]);

  useEffect(() => {
    if (!form.propertyId || !form.locationTypeCode) return undefined;
    const handle = window.setTimeout(() => { void refreshDefaults(form, !saved || touched.current); }, 350);
    return () => window.clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.propertyId, form.locationTypeCode, form.locationName, form.storageLocationCode, form.contactUserId, saved]);

  const selectedPlantId = properties.find((row) => row.id === form.propertyId)?.plantId ?? defaults?.plantId ?? null;
  useEffect(() => {
    if (!selectedPlantId) {
      setStorageOptions([]);
      return;
    }
    getPlantStorageLocations(selectedPlantId).then(setStorageOptions).catch(() => setStorageOptions([]));
  }, [selectedPlantId]);

  const addStorageLocation = async () => {
    const code = (newStorageCode ?? "").trim();
    if (!selectedPlantId || !code) return;
    setAddingStorage(true);
    try {
      const addedCode = await createPlantStorageLocation(selectedPlantId, { code });
      setStorageOptions(await getPlantStorageLocations(selectedPlantId));
      setManual("storageLocationCode", addedCode);
      setNewStorageCode(null);
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Could not add the storage location.");
    } finally {
      setAddingStorage(false);
    }
  };

  const changeOutlet = (outletId: string) => {
    const outlet = outlets.find((row) => row.id === outletId);
    setForm((current) => ({
      ...current,
      outletId: outletId || null,
      locationName: current.locationName || outlet?.outletName || "",
      locationCode: current.locationCode || outlet?.outletCode || "",
      storageLocationCode: current.storageLocationCode || outlet?.storageLocation || "",
    }));
  };

  const reset = () => {
    setForm(toForm(location, startProperty, defaultParentLocationId));
    setChoices(choicesOf(config));
    touched.current = false;
  };

  const validate = (): string | null => {
    if (!form.propertyId) return "Select the property of the location.";
    if (!form.locationCode.trim() || !form.locationName.trim()) return "Enter a location code and a location name.";
    if (!form.locationTypeCode && form.locationType !== "VENUE") return "Select the location type.";
    if (template?.storageLocation === "REQUIRED" && !(form.storageLocationCode ?? "").trim()) {
      return `${template.name} needs a storage location from its plant.`;
    }
    if ([form.glAccount, form.costCenter, form.profitCenter].some((value) => (value ?? "").trim().length > MAX_ACCOUNT)) {
      return `Use at most ${MAX_ACCOUNT} characters for the GL account, cost center and profit center.`;
    }
    for (const time of [form.openingTime, form.closingTime]) {
      if (time && !TIME_PATTERN.test(time)) return "Enter opening and closing times as HH:mm.";
    }
    if (form.effectiveFrom && form.effectiveTo && form.effectiveFrom > form.effectiveTo) {
      return "The effective end date cannot be before the effective start date.";
    }
    return null;
  };

  const handleSave = async () => {
    const problem = validate();
    if (problem) {
      toastService.error(problem);
      return;
    }
    const payload: SilaLocationWrite = {
      ...form,
      locationCode: form.locationCode.trim(),
      locationName: form.locationName.trim(),
      outletId: isOutlet ? form.outletId : null,
      storeCategory: form.locationType === "STORE" ? form.storeCategory : null,
      storageLocationCode: trimmed(form.storageLocationCode),
      parentLocationId: isVenue ? null : form.parentLocationId || null,
      glAccount: trimmed(form.glAccount),
      costCenter: trimmed(form.costCenter),
      profitCenter: trimmed(form.profitCenter),
      transferEnabled: isVenue ? false : form.transferEnabled,
      salesEnabled: isVenue ? false : form.salesEnabled,
      description: form.description?.trim() ?? "",
      locationTypeCode: form.locationTypeCode || null,
      managerUserId: userPayload(manager, location?.managerUserId).id,
      managerUserType: userPayload(manager, location?.managerUserId).type,
      contactUserId: userPayload(contact, location?.contactUserId).id,
      contactUserType: userPayload(contact, location?.contactUserId).type,
      physicalAddress: trimmedOrClear(form.physicalAddress),
      fieldOrigins: { ...origins },
      inventoryEnabled: isVenue ? false : form.inventoryEnabled,
      consumptionEnabled: isVenue ? false : form.consumptionEnabled,
      shortName: trimmedOrClear(form.shortName),
      locationCategory: trimmedOrClear(form.locationCategory),
      businessUnit: trimmedOrClear(form.businessUnit),
      locationManager: trimmedOrClear(form.locationManager),
      contactPerson: trimmedOrClear(form.contactPerson),
      contactDetails: trimmedOrClear(form.contactDetails),
      address: trimmedOrClear(form.address),
      timeZone: trimmedOrClear(form.timeZone),
      operatingCalendar: trimmedOrClear(form.operatingCalendar),
      openingTime: trimmedOrClear(form.openingTime),
      closingTime: trimmedOrClear(form.closingTime),
      effectiveFrom: form.effectiveFrom || null,
      effectiveTo: form.effectiveTo || null,
      purchasingOrganization: trimmedOrClear(form.purchasingOrganization),
      purchasingGroup: trimmedOrClear(form.purchasingGroup),
      department: trimmedOrClear(form.department),
      controllingArea: trimmedOrClear(form.controllingArea),
      valuationArea: trimmedOrClear(form.valuationArea),
      defaultCurrency: trimmedOrClear(form.defaultCurrency).toUpperCase(),
    };
    const inherit: string[] = [];
    if (!isVenue) {
      INHERITABLE.forEach(({ key, field }) => {
        const choice = choices[key] ?? "INHERIT";
        if (choice === "INHERIT") {
          if (saved) inherit.push(key);
        } else (payload as unknown as Record<string, unknown>)[field] = choice === "ON";
      });
    }
    payload.inheritCapabilities = inherit;

    setSaving(true);
    try {
      if (location) {
        await updateLocation(location.id, payload);
        toastService.success("Location saved.");
      } else {
        await createLocation(payload);
        toastService.success("Location created.");
      }
      onSaved();
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Could not save the location.");
    } finally {
      setSaving(false);
    }
  };

  const editable = canManage;
  const readOnly = !editable;
  const text = (id: string, field: keyof SilaLocationWrite, extra?: React.InputHTMLAttributes<HTMLInputElement>) => (
    <input
      id={id}
      value={(form[field] as string | null | undefined) ?? ""}
      readOnly={readOnly}
      onChange={(event) => setField(field, event.target.value as never)}
      {...extra}
    />
  );

  const readiness = config?.readiness;

  return (
    <div className="sila-me sinv-page lic-page lic-mm lic-lm" data-testid="location-detail">
      <header className="lic-header">
        <div className="lic-brand">
          <button type="button" className="lic-icon-btn" onClick={onBack} aria-label="Back to locations" title="Back to locations">
            <ArrowLeft size={16} aria-hidden />
          </button>
          <div>
            <p className="lic-eyebrow">Location Master{location ? ` · ${location.locationCode}` : ""}</p>
            <h1>{location ? location.locationName : "New location"}</h1>
          </div>
        </div>
        <div className="lic-header__right">
          {location && (
            <span className={`lic-pill lic-pill--${location.status === "INACTIVE" ? "amber" : "green"}`}>
              {location.status === "INACTIVE" ? "Inactive" : "Active"}
            </span>
          )}
          {readiness && (
            <span className={`lic-pill lic-pill--${readinessTone(readiness.status)}`} title={`${readiness.errorCount} blocking, ${readiness.warningCount} to complete`}>
              {readinessLabel(readiness.status)}
            </span>
          )}
        </div>
      </header>

      <nav className="lic-card lic-lm-tabs" role="tablist" aria-label="Location configuration">
        {tabs.map((row) => (
          <button
            key={row.id}
            type="button"
            role="tab"
            aria-selected={activeTab === row.id}
            className={activeTab === row.id ? "is-on" : ""}
            onClick={() => setTab(row.id)}
          >
            {row.label}
          </button>
        ))}
      </nav>

      <section className="lic-card lic-lm-panel" role="tabpanel">
        {activeTab === "general" && (
          <div className="lic-lm-grid">
            <Field id="lm-type" label="Location type" required hint={template ? `${template.name}: ${template.features.join(", ")}` : undefined}>
              <select
                id="lm-type"
                value={form.locationTypeCode ?? ""}
                disabled={readOnly || (form.locationType === "VENUE" && !form.locationTypeCode)}
                onChange={(event) => { void changeTemplate(event.target.value); }}
              >
                {!form.locationTypeCode && <option value="">{form.locationType === "VENUE" ? "Venue (legacy)" : "Select the location type"}</option>}
                {typeOptions.map((row) => <option key={row.code} value={row.code}>{row.name}</option>)}
              </select>
            </Field>
            <SilaSearchableSelect
              label="Parent property"
              required
              placeholder="Select a property"
              value={form.propertyId}
              disabled={readOnly || (saved && (config?.childCount ?? 0) > 0)}
              options={[
                ...properties.map((row) => ({ value: row.id, label: `${row.propertyName} (${row.plantCode})` })),
                ...(location && !properties.some((row) => row.id === location.propertyId)
                  ? [{ value: location.propertyId, label: location.propertyName || "Current property" }]
                  : []),
              ]}
              onChange={changeProperty}
              infoText={saved && (config?.childCount ?? 0) > 0 ? "Move the child locations first to change the property." : undefined}
            />
            <div className="lic-lm-derived" data-testid="location-derived" aria-label="Derived from the parent property">
              <span><em>Property ID</em>{form.propertyId ? form.propertyId.slice(0, 8).toUpperCase() : "—"}</span>
              <span><em>Company code</em>{defaults?.companyCode ?? location?.companyCode ?? property?.companyCode ?? "—"}</span>
              <span><em>Plant code</em>{defaults?.plantCode ?? location?.plantCode ?? property?.plantCode ?? "—"}</span>
              <span><em>Country</em>{defaults?.country ?? property?.country ?? "—"}</span>
              <span><em>Timezone</em>{property?.timeZone ?? form.timeZone ?? "—"}</span>
            </div>
            {defaults?.warnings.map((warning) => <p key={warning} className="lic-lm-note" role="status">{warning}</p>)}
            {isOutlet ? (
              <SilaSearchableSelect
                label="Outlet"
                placeholder="Optional"
                value={form.outletId ?? ""}
                disabled={readOnly || !form.propertyId}
                options={[
                  ...propertyOutlets.map((outlet) => ({ value: outlet.id, label: outlet.outletName })),
                  ...(location?.outletId && !propertyOutlets.some((outlet) => outlet.id === location.outletId)
                    ? [{ value: location.outletId, label: location.outletName || "Current outlet" }]
                    : []),
                ]}
                onChange={changeOutlet}
                infoText="Optional. Link a POS outlet only if this location has its own; the parent location, or the property, is enough."
              />
            ) : isVenue ? null : (
              <Field id="lm-category" label="Store category" required>
                <select id="lm-category" value={form.storeCategory ?? ""} disabled={readOnly} onChange={(event) => setField("storeCategory", event.target.value || null)}>
                  {SILA_STORE_CATEGORIES.map((category) => <option key={category} value={category}>{silaLabel(category)}</option>)}
                </select>
              </Field>
            )}
            <Field id="lm-code" label="Location code" required>{text("lm-code", "locationCode")}</Field>
            <Field id="lm-name" label="Location name" required>{text("lm-name", "locationName")}</Field>
            <Field id="lm-short" label="Short name">{text("lm-short", "shortName", { maxLength: 40 })}</Field>
            <Field
              id="lm-loc-category"
              label="Location category"
              origin={effectiveOrigin(origins, "locationCategory", form.locationCategory)}
              onReset={() => { void resetToDefault("locationCategory"); }}
              hint={defaults && defaults.category.value && !defaults.categoryExists ? `"${defaults.category.value}" is not in the category list yet.` : undefined}
            >
              <div className="lic-lm-inline">
                <select id="lm-loc-category" value={form.locationCategory ?? ""} disabled={readOnly} onChange={(event) => setManual("locationCategory", event.target.value)}>
                  <option value="">Select a category</option>
                  {[...categories.map((row) => row.name), ...(form.locationCategory && !categories.some((row) => row.name === form.locationCategory) ? [form.locationCategory] : [])]
                    .map((name) => <option key={name} value={name}>{name}</option>)}
                </select>
                {!readOnly && <button type="button" className="lic-lm-link" onClick={() => setAddLookup("category")}>+ Add New Category</button>}
              </div>
            </Field>
            <Field
              id="lm-bu"
              label="Business unit"
              origin={effectiveOrigin(origins, "businessUnit", form.businessUnit)}
              onReset={() => { void resetToDefault("businessUnit"); }}
              hint={defaults && defaults.businessUnit.value && !defaults.businessUnitExists ? `"${defaults.businessUnit.value}" does not exist yet. Add it as a business unit?` : undefined}
            >
              <div className="lic-lm-inline">
                <select id="lm-bu" value={form.businessUnit ?? ""} disabled={readOnly} onChange={(event) => setManual("businessUnit", event.target.value)}>
                  <option value="">Select a business unit</option>
                  {[...units.map((row) => row.name), ...(form.businessUnit && !units.some((row) => row.name === form.businessUnit) ? [form.businessUnit] : [])]
                    .map((name) => <option key={name} value={name}>{name}</option>)}
                </select>
                {!readOnly && <button type="button" className="lic-lm-link" onClick={() => setAddLookup("business-unit")}>+ Add</button>}
              </div>
            </Field>
            {!isVenue && (
              <SilaSearchableSelect
                label="Parent location"
                placeholder={property ? `${property.propertyName} (property)` : "Property"}
                value={form.parentLocationId ?? ""}
                disabled={readOnly || !form.propertyId}
                options={parentOptions}
                onChange={(parentLocationId) => setField("parentLocationId", parentLocationId || null)}
                infoText="Defaults to the property. Pick another active location of the same property to nest under it; capabilities not set here are inherited from it."
              />
            )}
            {template?.storageLocation !== "NOT_APPLICABLE" && !isVenue && (
              <Field
                id="lm-storage"
                label="Storage location"
                required={template?.storageLocation === "REQUIRED"}
                origin={effectiveOrigin(origins, "storageLocationCode", form.storageLocationCode)}
                hint={storageOptions.length === 0 ? "No storage location is known for the plant yet; enter the SAP storage location code." : "From the plant of the property."}
              >
                {storageOptions.length > 0 ? (
                  <div className="lic-lm-inline">
                    <select id="lm-storage" value={form.storageLocationCode ?? ""} disabled={readOnly} onChange={(event) => setManual("storageLocationCode", event.target.value)}>
                      <option value="">{template?.storageLocation === "REQUIRED" ? "Select a storage location" : "None"}</option>
                      {[...storageOptions, ...(form.storageLocationCode && !storageOptions.includes(form.storageLocationCode) ? [form.storageLocationCode] : [])]
                        .map((code) => <option key={code} value={code}>{code}</option>)}
                    </select>
                    {!readOnly && newStorageCode === null && (
                      <button type="button" className="lic-lm-link" onClick={() => setNewStorageCode("")}>+ New storage location</button>
                    )}
                    {!readOnly && newStorageCode !== null && (
                      <>
                        <input
                          aria-label="New storage location code"
                          placeholder="Code, e.g. FL10"
                          maxLength={20}
                          value={newStorageCode}
                          disabled={addingStorage}
                          onChange={(event) => setNewStorageCode(event.target.value.toUpperCase())}
                          onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void addStorageLocation(); } }}
                        />
                        <button type="button" className="lic-lm-link" disabled={addingStorage || !newStorageCode.trim()} onClick={() => { void addStorageLocation(); }}>Add</button>
                        <button type="button" className="lic-lm-link" disabled={addingStorage} onClick={() => setNewStorageCode(null)}>Cancel</button>
                      </>
                    )}
                  </div>
                ) : (
                  <input id="lm-storage" value={form.storageLocationCode ?? ""} readOnly={readOnly} maxLength={40} onChange={(event) => setManual("storageLocationCode", event.target.value)} />
                )}
              </Field>
            )}
            <Field
              id="lm-manager"
              label="Location manager"
              hint={!manager && form.locationManager ? `Saved as text: ${form.locationManager}. Select a user to replace it.` : undefined}
            >
              <SilaUserLookupField id="lm-manager" user={manager} disabled={readOnly} onSelect={selectManager} />
            </Field>
            <Field id="lm-contact" label="Contact person" hint={!contact && form.contactPerson ? `Saved as text: ${form.contactPerson}. Select a user to replace it.` : undefined}>
              <div className="lic-lm-inline">
                <SilaUserLookupField id="lm-contact" user={contact} disabled={readOnly} onSelect={selectContact} />
                {!readOnly && (
                  <button type="button" className="lic-lm-link" disabled={!manager} onClick={() => selectContact(manager)}>Same as Location Manager</button>
                )}
              </div>
            </Field>
            <Field id="lm-contact-details" label="Contact details" hint="Read from the User Master. A contact person receives no permissions.">
              <input id="lm-contact-details" value={contact ? contactDetailsOf(contact) : form.contactDetails ?? ""} readOnly />
            </Field>
            <Field
              id="lm-gen-address"
              label="Generated address"
              wide
              origin={effectiveOrigin(origins, "address", form.address)}
              onReset={() => { void resetToDefault("address"); }}
              hint="Built from the company code, plant, property, location and storage location. It is not the physical address."
            >
              <div className="lic-lm-inline">
                <input id="lm-gen-address" value={form.address ?? ""} readOnly={readOnly} maxLength={200} onChange={(event) => setManual("address", event.target.value)} />
                {!readOnly && <button type="button" className="lic-lm-link" onClick={() => { void regenerate("address"); }}>Regenerate</button>}
              </div>
            </Field>
            <Field id="lm-physical" label="Physical address" wide hint="The street address of the location.">
              {text("lm-physical", "physicalAddress", { maxLength: 300 })}
            </Field>
            <Field
              id="lm-tz"
              label="Time zone"
              hint="IANA zone from the country of the company code; a location inherits the property timezone."
              origin={effectiveOrigin(origins, "timeZone", form.timeZone)}
              onReset={() => { void resetToDefault("timeZone"); }}
            >
              <input id="lm-tz" list="lm-tz-list" value={form.timeZone ?? ""} readOnly={readOnly} maxLength={80} onChange={(event) => setManual("timeZone", event.target.value)} />
              <datalist id="lm-tz-list">{zones.map((zone) => <option key={zone} value={zone} />)}</datalist>
            </Field>
            <Field id="lm-calendar" label="Operating calendar">{text("lm-calendar", "operatingCalendar", { maxLength: 80 })}</Field>
            <Field id="lm-open" label="Opening time" hint="HH:mm">{text("lm-open", "openingTime", { maxLength: 5, placeholder: "06:00" })}</Field>
            <Field id="lm-close" label="Closing time" hint="HH:mm">{text("lm-close", "closingTime", { maxLength: 5, placeholder: "23:00" })}</Field>
            <Field id="lm-from" label="Effective from">
              <input id="lm-from" type="date" value={form.effectiveFrom ?? ""} readOnly={readOnly} onChange={(event) => setField("effectiveFrom", event.target.value || null)} />
            </Field>
            <Field id="lm-to" label="Effective to">
              <input id="lm-to" type="date" value={form.effectiveTo ?? ""} readOnly={readOnly} onChange={(event) => setField("effectiveTo", event.target.value || null)} />
            </Field>
            <Field
              id="lm-description"
              label="Description"
              wide
              origin={effectiveOrigin(origins, "description", form.description)}
              onReset={() => { void resetToDefault("description"); }}
            >
              <div className="lic-lm-inline">
                <textarea id="lm-description" rows={2} maxLength={500} value={form.description ?? ""} readOnly={readOnly} onChange={(event) => setManual("description", event.target.value)} />
                {!readOnly && <button type="button" className="lic-lm-link" onClick={() => { void regenerate("description"); }}>Regenerate</button>}
              </div>
            </Field>
            {!readOnly && form.locationTypeCode && (
              <SilaLocationAssistant
                typeCode={form.locationTypeCode}
                appliedKeys={[
                  ...(form.inventoryEnabled !== false ? [CAP.INVENTORY] : []),
                  ...(form.transferEnabled ? [CAP.STOCK_TRANSFER] : []),
                  ...INHERITABLE.filter(({ key }) => choices[key] === "ON" || (choices[key] !== "OFF" && capabilities.some((row) => row.key === key && row.enabled))).map(({ key }) => key),
                ]}
                onApplyCapability={applyCapability}
              />
            )}
          </div>
        )}

        {activeTab === "organization" && (
          <div className="lic-lm-grid">
            <Field id="lm-company" label="Company code" hint="From the property.">
              <input id="lm-company" value={location?.companyCode ?? ""} readOnly />
            </Field>
            <Field id="lm-plant" label="Plant" hint="From the property.">
              <input id="lm-plant" value={location?.plantCode ?? property?.plantCode ?? ""} readOnly />
            </Field>
            <Field id="lm-sloc" label="ERP storage location" hint="Where the ERP owns the stock balances. Change it on the General tab.">
              <input id="lm-sloc" value={form.storageLocationCode ?? ""} readOnly />
            </Field>
            <Field id="lm-currency" label="Default currency" hint="ISO code, for example AED.">{text("lm-currency", "defaultCurrency", { maxLength: 3 })}</Field>
            <Field id="lm-porg" label="Purchasing organization">{text("lm-porg", "purchasingOrganization", { maxLength: 40 })}</Field>
            <Field id="lm-pgroup" label="Purchasing group">{text("lm-pgroup", "purchasingGroup", { maxLength: 40 })}</Field>
            <Field id="lm-dept" label="Department">{text("lm-dept", "department", { maxLength: 80 })}</Field>
            <Field id="lm-carea" label="Controlling area">{text("lm-carea", "controllingArea", { maxLength: 40 })}</Field>
            <Field id="lm-varea" label="Valuation area">{text("lm-varea", "valuationArea", { maxLength: 40 })}</Field>
            <Field id="lm-gl" label="GL account">{text("lm-gl", "glAccount", { maxLength: MAX_ACCOUNT })}</Field>
            <Field id="lm-cost" label="Cost center" hint="Used by Goods Issue only when no storage or plant mapping applies.">{text("lm-cost", "costCenter", { maxLength: MAX_ACCOUNT })}</Field>
            <Field id="lm-profit" label="Profit center">{text("lm-profit", "profitCenter", { maxLength: MAX_ACCOUNT })}</Field>
          </div>
        )}

        {activeTab === "inventory" && (
          <>
            <InventoryTab
              form={form}
              choices={choices}
              capabilities={capabilities}
              readOnly={readOnly}
              readiness={readiness ?? null}
              onChoice={(key, choice) => setChoices((current) => ({ ...current, [key]: choice }))}
              onField={setField}
              onOpenTab={setTab}
            />
            {location && (
              <SilaLocationKitchenPolicyPanel locationId={location.id} section="inventory" canManage={canManage} />
            )}
          </>
        )}

        {activeTab === "consumption" && location && (
          <SilaLocationKitchenPolicyPanel locationId={location.id} section="consumption" canManage={canManage} />
        )}
        {activeTab === "shortage" && location && (
          <SilaLocationKitchenPolicyPanel locationId={location.id} section="shortage" canManage={canManage} />
        )}
        {activeTab === "recipe" && location && (
          <SilaLocationKitchenPolicyPanel locationId={location.id} section="recipe" canManage={canManage} />
        )}
        {activeTab === "event" && location && (
          <SilaLocationKitchenPolicyPanel locationId={location.id} section="event" canManage={canManage} />
        )}
        {activeTab === "alerts" && location && (
          <SilaLocationKitchenPolicyPanel locationId={location.id} section="alerts" canManage={canManage} />
        )}

        {activeTab === "stockLevels" && location && (
          <StockLevelsTab location={location} canManage={canManage} onManage={() => setDialog("stocking")} version={config?.stockLevelCount ?? 0} />
        )}

        {activeTab === "goodsIssue" && location && <GoodsIssueTab location={location} savedCostCenter={location.costCenter} />}

        {activeTab === "access" && location && (
          <>
            <AccessTab location={location} canManage={canManage} onManage={() => setDialog("users")} />
            <SilaLocationKitchenPolicyPanel locationId={location.id} section="access" canManage={canManage} />
          </>
        )}
      </section>

      {(activeTab === "general" || activeTab === "organization" || activeTab === "inventory") && editable && (
        <footer className="lic-card lic-lm-actions">
          <span className="lic-lm-actions__state">{dirty ? "Unsaved changes" : saved ? "All changes saved" : "Fill in the required fields"}</span>
          <button type="button" className="lic-btn lic-btn--ghost" onClick={saved ? reset : onBack} disabled={saving}>
            <Undo2 size={15} aria-hidden /> {saved ? "Cancel changes" : "Cancel"}
          </button>
          <button type="button" className="lic-btn lic-btn--primary" onClick={handleSave} disabled={saving || (saved && !dirty)}>
            <Save size={15} aria-hidden /> {saving ? "Saving..." : saved ? "Save" : "Create location"}
          </button>
        </footer>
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
      {typeImpact && (
        <ImpactDialog
          heading="Change location type"
          impact={typeImpact.impact}
          confirmText="Change type"
          onCancel={() => setTypeImpact(null)}
          onConfirm={() => { applyTemplate(typeImpact.code); setTypeImpact(null); }}
        />
      )}

      {dialog === "stocking" && location && (
        <SilaLocationStockingDialog location={location} onClose={() => { setDialog(null); onSaved(); }} />
      )}
      {dialog === "users" && location && (
        <SilaLocationUsersDialog location={location} onClose={() => setDialog(null)} onSaved={() => { setDialog(null); onSaved(); }} />
      )}
    </div>
  );
};

interface InventoryTabProps {
  form: SilaLocationWrite;
  choices: Record<string, CapabilityChoice>;
  capabilities: SilaLocationConfiguration["capabilities"];
  readOnly: boolean;
  readiness: SilaLocationConfiguration["readiness"] | null;
  onChoice: (key: string, choice: CapabilityChoice) => void;
  onField: <K extends keyof SilaLocationWrite>(field: K, value: SilaLocationWrite[K]) => void;
  onOpenTab: (tab: LocationTabId) => void;
}

const SOURCE_TEXT: Record<string, string> = { LOCATION: "Set on this location", PARENT: "Inherited", DEFAULT: "Default" };

const InventoryTab: React.FC<InventoryTabProps> = ({ form, choices, capabilities, readOnly, readiness, onChoice, onField, onOpenTab }) => (
  <div className="lic-lm-stack">
    <div>
      <h2 className="lic-lm-h">Capabilities</h2>
      <p className="lic-lm-sub">
        What this location can do. A value left on <em>Inherit</em> comes from the nearest parent location that sets one,
        else from the default for the location type.
      </p>
      <div className="lic-lm-caps">
        <label className="lic-lm-cap">
          <span>
            <strong>{CAPABILITY_LABELS.INVENTORY.label}</strong>
            <small>{CAPABILITY_LABELS.INVENTORY.help}</small>
          </span>
          <input type="checkbox" disabled={readOnly} checked={form.inventoryEnabled !== false} onChange={(event) => onField("inventoryEnabled", event.target.checked)} />
        </label>
        <label className="lic-lm-cap">
          <span>
            <strong>{CAPABILITY_LABELS.STOCK_TRANSFER.label}</strong>
            <small>{CAPABILITY_LABELS.STOCK_TRANSFER.help}</small>
          </span>
          <input type="checkbox" disabled={readOnly} checked={form.transferEnabled} onChange={(event) => onField("transferEnabled", event.target.checked)} />
        </label>
        {INHERITABLE.map(({ key }) => {
          const capability = capabilities.find((row) => row.key === key);
          const choice = choices[key] ?? "INHERIT";
          const effective = capability?.enabled ?? false;
          return (
            <div key={key} className="lic-lm-cap">
              <span>
                <strong>{CAPABILITY_LABELS[key].label}</strong>
                <small>{CAPABILITY_LABELS[key].help}</small>
                {capability && choice === "INHERIT" && (
                  <small className="lic-lm-cap__source">
                    {effective ? "On" : "Off"} · {SOURCE_TEXT[capability.source] ?? capability.source}
                    {capability.sourceLocationName ? ` from ${capability.sourceLocationName}` : ""}
                  </small>
                )}
              </span>
              <select aria-label={`${CAPABILITY_LABELS[key].label} capability`} value={choice} disabled={readOnly} onChange={(event) => onChoice(key, event.target.value as CapabilityChoice)}>
                <option value="INHERIT">Inherit</option>
                <option value="ON">On</option>
                <option value="OFF">Off</option>
              </select>
            </div>
          );
        })}
        <label className="lic-lm-cap">
          <span>
            <strong>Consumption</strong>
            <small>Existing flag: consumption postings are allowed. It decides the Goods Issue default.</small>
          </span>
          <input type="checkbox" disabled={readOnly} checked={form.consumptionEnabled !== false} onChange={(event) => onField("consumptionEnabled", event.target.checked)} />
        </label>
        <label className="lic-lm-cap">
          <span>
            <strong>Sales</strong>
            <small>Existing flag: the location sells. It decides the POS default.</small>
          </span>
          <input type="checkbox" disabled={readOnly} checked={form.salesEnabled} onChange={(event) => onField("salesEnabled", event.target.checked)} />
        </label>
      </div>
    </div>

    {readiness && (
      <div>
        <h2 className="lic-lm-h">Configuration readiness</h2>
        <p className="lic-lm-sub">Each check is a fixed rule over the saved configuration. Blocking checks stop the operation they name.</p>
        <ul className="lic-lm-checks">
          {readiness.checks.map((check) => (
            <li key={check.code} className={check.passed ? "is-ok" : check.severity === "ERROR" ? "is-error" : "is-warn"}>
              {check.passed ? <Check size={15} aria-hidden /> : <CircleAlert size={15} aria-hidden />}
              <span>
                {check.message}
                {check.action && <small>{check.action}</small>}
              </span>
              {!check.passed && check.tab !== "general" && (
                <button type="button" className="lic-btn lic-btn--ghost lic-btn--sm" onClick={() => onOpenTab(check.tab as LocationTabId)}>
                  Open
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>
    )}
  </div>
);

interface StockLevelsTabProps {
  location: SilaLocation;
  canManage: boolean;
  onManage: () => void;
  version: number;
}

const STOCK_ROWS_SHOWN = 200;

const StockLevelsTab: React.FC<StockLevelsTabProps> = ({ location, canManage, onManage, version }) => {
  const [rows, setRows] = useState<SilaLocationMaterial[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  useEffect(() => {
    let active = true;
    setRows(null);
    setError(null);
    getLocationMaterials(location.id)
      .then((result) => active && setRows(result))
      .catch((err: unknown) => active && setError(err instanceof Error ? err.message : "Could not load the stock levels."));
    return () => {
      active = false;
    };
  }, [location.id, version]);

  const term = search.trim().toLowerCase();
  const visible = (rows ?? []).filter((row) => !term || row.materialCode.toLowerCase().includes(term) || row.description.toLowerCase().includes(term));
  const num = (value?: number | null) => (value === null || value === undefined ? "—" : value.toLocaleString());

  return (
    <div className="lic-lm-stack">
      <div className="lic-lm-toolbar">
        <div>
          <h2 className="lic-lm-h">Product stock levels</h2>
          <p className="lic-lm-sub">Minimum, par, reorder and maximum levels per product at this location. Levels are only changed by a person.</p>
        </div>
        {canManage && (
          <button type="button" className="lic-btn lic-btn--primary" onClick={onManage}>
            <Warehouse size={15} aria-hidden /> Manage stock levels
          </button>
        )}
      </div>
      {error ? (
        <EmptyState variant="error" title="Couldn't load the stock levels" description={error} />
      ) : rows === null ? (
        <Loader size={22} message="Loading stock levels..." />
      ) : rows.length === 0 ? (
        <EmptyState title="No product stock levels" description="Add the materials this location stocks with their levels." />
      ) : (
        <>
          <div className="lic-omni__bar lic-lm-search">
            <input type="search" aria-label="Search stock levels" placeholder="Search material code or description" value={search} onChange={(event) => setSearch(event.target.value)} />
            <span>{visible.length.toLocaleString()} of {rows.length.toLocaleString()} products</span>
          </div>
          <div className="lic-ledger">
            <table>
              <thead>
                <tr>
                  <th scope="col">Material</th>
                  <th scope="col">Stocking</th>
                  <th scope="col" className="is-num">On hand</th>
                  <th scope="col" className="is-num">Minimum</th>
                  <th scope="col" className="is-num">Par</th>
                  <th scope="col" className="is-num">Reorder</th>
                  <th scope="col" className="is-num">Maximum</th>
                  <th scope="col" className="is-num">Safety</th>
                </tr>
              </thead>
              <tbody>
                {visible.slice(0, STOCK_ROWS_SHOWN).map((row) => (
                  <tr key={row.materialId}>
                    <td>
                      <strong>{row.description || row.materialCode}</strong>
                      <small className="lic-mono">{row.materialCode} · {row.baseUom}</small>
                    </td>
                    <td>{row.stockingType === "ON_DEMAND" ? "On demand" : "Regular"}</td>
                    <td className="is-num">{num(row.onHandQty)}</td>
                    <td className="is-num">{num(row.minimumStock)}</td>
                    <td className="is-num">{num(row.parLevel)}</td>
                    <td className="is-num">{num(row.reorderPoint)}</td>
                    <td className="is-num">{num(row.maximumStock)}</td>
                    <td className="is-num">{num(row.safetyStock)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {visible.length > STOCK_ROWS_SHOWN && (
            <p className="lic-lm-sub">Showing the first {STOCK_ROWS_SHOWN} of {visible.length.toLocaleString()}. Search to narrow the list.</p>
          )}
        </>
      )}
    </div>
  );
};

interface GoodsIssueTabProps {
  location: SilaLocation;
  savedCostCenter?: string | null;
}

const GoodsIssueTab: React.FC<GoodsIssueTabProps> = ({ location, savedCostCenter }) => {
  const [preview, setPreview] = useState<SilaLocationCostCenterPreview | null>(null);
  const [mappings, setMappings] = useState<SilaGoodsIssueCostCenter[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [result, rows] = await Promise.all([
        getLocationCostCenterPreview(location.id),
        getGoodsIssueCostCenters().catch(() => [] as SilaGoodsIssueCostCenter[]),
      ]);
      setPreview(result);
      setMappings(rows.filter((row) => row.propertyId === location.propertyId && row.status !== "INACTIVE"));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not determine the cost center.");
    } finally {
      setLoading(false);
    }
  }, [location.id, location.propertyId]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <Loader size={22} message="Determining the cost center..." />;
  if (error) return <EmptyState variant="error" title="Couldn't determine the cost center" description={error} />;

  const storage = (location.storageLocationCode ?? "").toUpperCase();
  const applicable = mappings.filter((row) => row.scope === "PLANT" || (row.scope === "STORAGE" && row.storageLocationCode.toUpperCase() === storage));

  return (
    <div className="lic-lm-stack">
      <div>
        <h2 className="lic-lm-h">Goods Issue cost center</h2>
        <p className="lic-lm-sub">
          The cost center Goods Issue posts to for this location. The determination is the one the ERP posting uses:
          storage location mapping first, then the plant mapping, then the cost center saved on the location.
        </p>
      </div>
      <div className={`lic-lm-result${preview?.costCenter ? "" : " is-error"}`} data-testid="gi-cost-center-preview">
        <span>Resolved cost center</span>
        <strong>{preview?.costCenter || "None"}</strong>
        <small>{COST_CENTER_SOURCE_LABELS[preview?.source ?? "NONE"] ?? preview?.source}</small>
      </div>
      <div className="lic-ledger">
        <table>
          <thead>
            <tr>
              <th scope="col">Order</th>
              <th scope="col">Rule</th>
              <th scope="col">Applies</th>
              <th scope="col">Cost center</th>
            </tr>
          </thead>
          <tbody>
            {[
              { order: 1, rule: "Storage location mapping", scope: "STORAGE" },
              { order: 2, rule: "Plant mapping", scope: "PLANT" },
            ].map((rule) => {
              const hit = applicable.find((row) => row.scope === rule.scope);
              return (
                <tr key={rule.scope} className={preview?.source === `${rule.scope}_MAPPING` ? "is-open" : ""}>
                  <td>{rule.order}</td>
                  <td>{rule.rule}</td>
                  <td>{rule.scope === "STORAGE" ? (storage ? `Storage location ${storage}` : "No storage location on the location") : "Whole plant"}</td>
                  <td>{hit ? hit.costCenter : "No mapping"}</td>
                </tr>
              );
            })}
            <tr className={preview?.source === "LOCATION" ? "is-open" : ""}>
              <td>3</td>
              <td>Cost center saved on the location</td>
              <td>This location</td>
              <td>{savedCostCenter || "Not set"}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="lic-lm-sub">
        The storage and plant mappings are still maintained under Setup, Goods Issue cost centers. They stay in force
        and unchanged until their move into Location Master has been validated.
      </p>
    </div>
  );
};

interface AccessTabProps {
  location: SilaLocation;
  canManage: boolean;
  onManage: () => void;
}

const AccessTab: React.FC<AccessTabProps> = ({ location, canManage, onManage }) => {
  const [users, setUsers] = useState<SilaLocationUser[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setUsers(null);
    setError(null);
    getLocationUsers(location.id)
      .then((rows) => active && setUsers(rows))
      .catch((err: unknown) => active && setError(err instanceof Error ? err.message : "Could not load the users."));
    return () => {
      active = false;
    };
  }, [location.id, location.userCount]);

  return (
    <div className="lic-lm-stack">
      <div className="lic-lm-toolbar">
        <div>
          <h2 className="lic-lm-h">User access</h2>
          <p className="lic-lm-sub">Users assigned to this location see it in SILA ME and SILA Store. Users of its outlet see it through the outlet.</p>
        </div>
        {canManage && (
          <button type="button" className="lic-btn lic-btn--primary" onClick={onManage}>
            <Users size={15} aria-hidden /> Assign users
          </button>
        )}
      </div>
      {error ? (
        <EmptyState variant="error" title="Couldn't load the users" description={error} />
      ) : users === null ? (
        <Loader size={22} message="Loading users..." />
      ) : users.length === 0 ? (
        <EmptyState title="No users assigned" description="Assign the users who work at this location." />
      ) : (
        <div className="lic-ledger">
          <table>
            <thead>
              <tr>
                <th scope="col">User</th>
                <th scope="col">Email</th>
                <th scope="col">Role</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.userId}>
                  <td><strong>{user.name || user.userId}</strong></td>
                  <td>{user.email || "—"}</td>
                  <td>{user.roleName || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default SilaLocationDetail;
