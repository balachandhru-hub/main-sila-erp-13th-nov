import React, { useCallback, useEffect, useMemo, useState } from "react";
import { toastService } from "@vosox/shared-ui";
import type { SilaCompanyCode } from "../../../api/silaMe/silaMasterDataApi";
import {
  createPlant,
  getPlantHistory,
  getPlants,
  setPlantActive,
  updatePlant,
  type SilaPlant,
  type SilaPlantWrite,
} from "../../../api/silaMe/silaOrganizationApi";
import { timeZones, trimmedOrNull } from "../inventory/silaOrganizationModel";
import { receivingBadgeClass, receivingLabel } from "./receivingFormat";

interface SilaPlantsPanelProps {
  companyCode: SilaCompanyCode;
  canManage: boolean;
}

const emptyForm = (companyCode: SilaCompanyCode): SilaPlantWrite => ({
  plantCode: "",
  plantName: "",
  description: "",
  country: companyCode.country ?? "",
  address: "",
  timeZone: "",
  currency: companyCode.currency ?? "",
  externalPlantCode: "",
  integrationSource: "",
  effectiveFrom: "",
  effectiveTo: "",
});

const toForm = (plant: SilaPlant): SilaPlantWrite => ({
  plantCode: plant.plantCode,
  plantName: plant.plantName,
  description: plant.description ?? "",
  country: plant.country ?? "",
  address: plant.address ?? "",
  timeZone: plant.timeZone ?? "",
  currency: plant.currency ?? "",
  externalPlantCode: plant.externalPlantCode ?? "",
  integrationSource: plant.integrationSource ?? "",
  effectiveFrom: plant.effectiveFrom ? plant.effectiveFrom.slice(0, 10) : "",
  effectiveTo: plant.effectiveTo ? plant.effectiveTo.slice(0, 10) : "",
});

type Mode = { kind: "list" } | { kind: "form"; plant: SilaPlant | null; readOnly: boolean };

/** Plants of one company code: create, change, view, activate / deactivate and the properties and locations assigned. */
const SilaPlantsPanel: React.FC<SilaPlantsPanelProps> = ({ companyCode, canManage }) => {
  const [plants, setPlants] = useState<SilaPlant[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [mode, setMode] = useState<Mode>({ kind: "list" });
  const [form, setForm] = useState<SilaPlantWrite>(emptyForm(companyCode));
  const [history, setHistory] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [changing, setChanging] = useState<string | null>(null);
  const zones = useMemo(() => timeZones(), []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setPlants(await getPlants({ companyCodeId: companyCode.id, search, status }));
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Could not load the plants.");
    } finally {
      setLoading(false);
    }
  }, [companyCode.id, search, status]);

  useEffect(() => {
    const handle = window.setTimeout(() => void load(), 250);
    return () => window.clearTimeout(handle);
  }, [load]);

  const open = async (plant: SilaPlant | null, readOnly: boolean) => {
    setForm(plant ? toForm(plant) : emptyForm(companyCode));
    setHistory([]);
    setMode({ kind: "form", plant, readOnly });
    if (plant) {
      try {
        setHistory(await getPlantHistory(plant.id));
      } catch {
        setHistory([]);
      }
    }
  };

  const set = (key: keyof SilaPlantWrite, value: string) => setForm((current) => ({ ...current, [key]: value }));

  const handleSave = async () => {
    if (mode.kind !== "form") return;
    const plantCode = form.plantCode.trim().toUpperCase();
    if (!plantCode || !/^[A-Z0-9][A-Z0-9_./-]*$/.test(plantCode)) return toastService.error("Enter a plant code: letters, digits and _ . / -");
    if (!form.plantName.trim()) return toastService.error("Enter the plant name.");
    const country = (form.country ?? "").trim().toUpperCase();
    if (country && !/^[A-Z]{2,3}$/.test(country)) return toastService.error("Country: a 2 or 3 letter ISO code, for example AE.");
    const currency = (form.currency ?? "").trim().toUpperCase();
    if (currency && !/^[A-Z]{3}$/.test(currency)) return toastService.error("Currency: a 3 letter ISO code, for example AED.");
    if (form.effectiveFrom && form.effectiveTo && form.effectiveTo < form.effectiveFrom) return toastService.error("Effective to must not be before effective from.");
    const request: SilaPlantWrite = {
      plantCode,
      plantName: form.plantName.trim(),
      description: trimmedOrNull(form.description),
      country: country || null,
      address: trimmedOrNull(form.address),
      timeZone: trimmedOrNull(form.timeZone),
      currency: currency || null,
      externalPlantCode: trimmedOrNull(form.externalPlantCode),
      integrationSource: trimmedOrNull(form.integrationSource),
      effectiveFrom: form.effectiveFrom || null,
      effectiveTo: form.effectiveTo || null,
    };
    setSaving(true);
    try {
      if (mode.plant) await updatePlant(mode.plant.id, request);
      else await createPlant(companyCode.id, request);
      toastService.success(`Plant ${plantCode} saved.`);
      setMode({ kind: "list" });
      await load();
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Could not save the plant.");
    } finally {
      setSaving(false);
    }
    return undefined;
  };

  const toggle = async (plant: SilaPlant) => {
    setChanging(plant.id);
    try {
      await setPlantActive(plant.id, plant.status === "INACTIVE");
      toastService.success(`Plant ${plant.plantCode} ${plant.status === "INACTIVE" ? "activated" : "deactivated"}.`);
      await load();
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Could not change the plant.");
    } finally {
      setChanging(null);
    }
  };

  if (mode.kind === "form") {
    const { plant, readOnly } = mode;
    const field = (id: string, label: string, key: keyof SilaPlantWrite, extra: React.InputHTMLAttributes<HTMLInputElement> = {}, required = false) => (
      <div className="sila-field">
        <label className="sila-label" htmlFor={id}>{label}{required && <span className="sila-required">*</span>}</label>
        <input id={id} className="sila-input" value={form[key] ?? ""} disabled={saving} readOnly={readOnly} onChange={(event) => set(key, event.target.value)} {...extra} />
      </div>
    );
    return (
      <div className="sila-form-grid" data-testid="plant-form">
        {field("lm21-plant-code", "Plant code", "plantCode", { maxLength: 40, disabled: saving || !!plant?.propertyCount || readOnly }, true)}
        {field("lm21-plant-name", "Plant name", "plantName", { maxLength: 200 }, true)}
        <div className="sila-field">
          <label className="sila-label" htmlFor="lm21-plant-cc">Company code</label>
          <input id="lm21-plant-cc" className="sila-input" value={`${companyCode.code} · ${companyCode.name}`} readOnly />
        </div>
        {field("lm21-plant-country", "Country", "country", { maxLength: 3, placeholder: companyCode.country ?? "AE" })}
        {field("lm21-plant-currency", "Currency", "currency", { maxLength: 3, placeholder: companyCode.currency ?? "AED" })}
        <div className="sila-field">
          <label className="sila-label" htmlFor="lm21-plant-tz">Timezone</label>
          <input id="lm21-plant-tz" className="sila-input" list="lm21-plant-tz-list" value={form.timeZone ?? ""} disabled={saving} readOnly={readOnly}
            placeholder="Defaults from the country" onChange={(event) => set("timeZone", event.target.value)} />
          <datalist id="lm21-plant-tz-list">{zones.map((zone) => <option key={zone} value={zone} />)}</datalist>
        </div>
        {field("lm21-plant-ext", "External ERP plant code", "externalPlantCode", { maxLength: 40 })}
        {field("lm21-plant-src", "Integration source", "integrationSource", { maxLength: 40, placeholder: "SAP, ARIBA, MANUAL" })}
        {field("lm21-plant-from", "Effective from", "effectiveFrom", { type: "date" })}
        {field("lm21-plant-to", "Effective to", "effectiveTo", { type: "date" })}
        <div className="sila-field" style={{ gridColumn: "1 / -1" }}>
          <label className="sila-label" htmlFor="lm21-plant-address">Address</label>
          <input id="lm21-plant-address" className="sila-input" maxLength={300} value={form.address ?? ""} disabled={saving} readOnly={readOnly} onChange={(event) => set("address", event.target.value)} />
        </div>
        <div className="sila-field" style={{ gridColumn: "1 / -1" }}>
          <label className="sila-label" htmlFor="lm21-plant-desc">Description</label>
          <textarea id="lm21-plant-desc" className="sila-input" rows={2} maxLength={500} value={form.description ?? ""} disabled={saving} readOnly={readOnly} onChange={(event) => set("description", event.target.value)} />
        </div>
        <p className="sila-hint" style={{ gridColumn: "1 / -1", margin: 0 }}>
          Country, currency and timezone left blank default from the company code. A plant is never created from SAP automatically.
        </p>
        {plant && (
          <div style={{ gridColumn: "1 / -1" }}>
            <strong>Assigned properties ({plant.propertyCount}) and locations ({plant.locationCount})</strong>
            {plant.properties.length === 0 ? (
              <p className="sila-hint">No property is assigned to this plant yet.</p>
            ) : (
              <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
                {plant.properties.map((property) => <li key={property.id}>{property.propertyName} · {property.locationCount} location(s)</li>)}
              </ul>
            )}
            {history.length > 0 && (
              <>
                <strong style={{ display: "block", marginTop: 10 }}>History</strong>
                <ul style={{ margin: "6px 0 0", paddingLeft: 18, maxHeight: 120, overflow: "auto" }}>
                  {history.map((entry, index) => <li key={`${index}-${entry}`}>{entry}</li>)}
                </ul>
              </>
            )}
          </div>
        )}
        <div style={{ gridColumn: "1 / -1", display: "flex", gap: 8, justifyContent: "flex-end" }}>
          <button type="button" className="sila-btn sila-btn--secondary sila-btn--sm" disabled={saving} onClick={() => setMode({ kind: "list" })}>
            {readOnly ? "Back" : "Cancel"}
          </button>
          {!readOnly && canManage && (
            <button type="button" className="sila-btn sila-btn--primary sila-btn--sm" disabled={saving} onClick={handleSave}>
              {saving ? "Saving..." : "Save plant"}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div data-testid="plant-list">
      <div style={{ display: "flex", gap: 8, marginBottom: 10, flexWrap: "wrap" }}>
        <input className="sila-input" style={{ flex: "1 1 180px" }} placeholder="Search plants" aria-label="Search plants" value={search} onChange={(event) => setSearch(event.target.value)} />
        <select className="sila-input" style={{ width: 140 }} aria-label="Plant status" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
        </select>
        {canManage && <button type="button" className="sila-btn sila-btn--primary sila-btn--sm" onClick={() => open(null, false)}>Add plant</button>}
      </div>
      <div className="sila-table-wrap" style={{ maxHeight: 300, overflow: "auto" }}>
        <table className="sila-table">
          <thead>
            <tr><th>Plant</th><th>Name</th><th>Country</th><th>Properties</th><th>Locations</th><th>Status</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={7}>Loading...</td></tr>}
            {!loading && plants.length === 0 && <tr><td colSpan={7}>No plants for this company code.</td></tr>}
            {plants.map((plant) => (
              <tr key={plant.id}>
                <td className="sila-cell-strong">{plant.plantCode}</td>
                <td>{plant.plantName}</td>
                <td>{plant.country || "—"}</td>
                <td>{plant.propertyCount}</td>
                <td>{plant.locationCount}</td>
                <td><span className={receivingBadgeClass(plant.status)}>{receivingLabel(plant.status)}</span></td>
                <td>
                  <div className="srcv-actions">
                    <button type="button" className="sila-btn sila-btn--secondary sila-btn--sm" aria-label={`View plant ${plant.plantCode}`} onClick={() => open(plant, true)}>View</button>
                    {canManage && (
                      <>
                        <button type="button" className="sila-btn sila-btn--secondary sila-btn--sm" aria-label={`Edit plant ${plant.plantCode}`} onClick={() => open(plant, false)}>Edit</button>
                        <button type="button" className="sila-btn sila-btn--secondary sila-btn--sm" aria-label={`${plant.status === "INACTIVE" ? "Activate" : "Deactivate"} plant ${plant.plantCode}`}
                          disabled={changing !== null} onClick={() => toggle(plant)}>
                          {plant.status === "INACTIVE" ? "Activate" : "Deactivate"}
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default SilaPlantsPanel;
