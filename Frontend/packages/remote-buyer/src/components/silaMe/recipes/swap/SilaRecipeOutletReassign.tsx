import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Store, X } from "lucide-react";
import { Loader, toastService } from "@vosox/shared-ui";
import { getLocations, type SilaLocation } from "../../../../api/silaMe/silaInventoryApi";
import { getProperties, type Property } from "../../../../api/propertyApi";
import {
  getRecipe,
  updateRecipe,
  type SilaRecipeDetail,
  type SilaRecipeOutletPriceWrite,
} from "../../../../api/silaMe/silaRecipeApi";
import { writeFromDetail } from "../recipeWriteModel";
import "./SilaSmartIngredientSwap.css";

export interface SilaRecipeOutletReassignProps {
  /** Single-recipe shortcut (still supported). */
  recipeId?: string;
  /** One or more recipes to reassign together. */
  recipeIds?: string[];
  recipeName?: string;
  canManage: boolean;
  onClose: () => void;
  onApplied?: () => void;
}

type OutletDraft = {
  id: string;
  label: string;
  menuPrice: string;
  posCode: string;
  posItem: string;
  currency: string | null;
};

const isAssignableLocation = (loc: SilaLocation): boolean => {
  const type = (loc.locationType || "").toUpperCase();
  return type.includes("OUTLET") || type.includes("STORE") || type.includes("KITCHEN") || type.includes("BAR");
};

const locationLabel = (loc: SilaLocation): string =>
  `${loc.locationName} (${loc.locationCode})${loc.propertyName ? ` · ${loc.propertyName}` : ""}`;

const normalizeRecipeIds = (recipeId?: string, recipeIds?: string[]): string[] => {
  const fromList = (recipeIds || []).filter(Boolean);
  if (fromList.length) return [...new Set(fromList)];
  return recipeId ? [recipeId] : [];
};

/** Swap-style drawer: reassign outlets with searchable add + per-outlet POS/price (supports multi-recipe). */
const SilaRecipeOutletReassign: React.FC<SilaRecipeOutletReassignProps> = ({
  recipeId,
  recipeIds,
  recipeName,
  canManage,
  onClose,
  onApplied,
}) => {
  const targetIds = useMemo(() => normalizeRecipeIds(recipeId, recipeIds), [recipeId, recipeIds]);
  const isBulk = targetIds.length > 1;

  const [primaryDetail, setPrimaryDetail] = useState<SilaRecipeDetail | null>(null);
  const [locations, setLocations] = useState<SilaLocation[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [drafts, setDrafts] = useState<OutletDraft[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [outletSearch, setOutletSearch] = useState("");
  const [propertyFilter, setPropertyFilter] = useState("");

  const load = useCallback(async () => {
    if (!targetIds.length) {
      setError("No recipes selected.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [recipe, locs, props] = await Promise.all([
        getRecipe(targetIds[0]),
        getLocations("ACTIVE"),
        getProperties().catch(() => [] as Property[]),
      ]);
      setPrimaryDetail(recipe);
      setProperties(props);
      const assignable = locs.filter(isAssignableLocation);
      setLocations(assignable.length ? assignable : locs);
      // Bulk starts blank so the chef defines the shared assignment; single keeps current outlets.
      if (isBulk) {
        setDrafts([]);
      } else {
        setDrafts(
          (recipe.outletPrices || []).map((row) => ({
            id: row.outletLocationId,
            label: `${row.locationName || "Outlet"}${row.locationCode ? ` (${row.locationCode})` : ""}`,
            menuPrice: row.menuPrice != null ? String(row.menuPrice) : "",
            posCode: row.posCode || recipe.posCode || "",
            posItem: row.posItem || recipe.posItem || "",
            currency: row.currency ?? recipe.currency ?? null,
          })),
        );
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not load recipe outlets.");
    } finally {
      setLoading(false);
    }
  }, [targetIds, isBulk]);

  useEffect(() => {
    void load();
  }, [load]);

  const assignedIds = useMemo(() => new Set(drafts.map((row) => row.id)), [drafts]);

  const propertyOptions = useMemo(() => {
    const nameById = new Map(properties.map((property) => [property.id, property.propertyName]));
    const byId = new Map<string, string>();
    for (const loc of locations) {
      if (!loc.propertyId || byId.has(loc.propertyId)) continue;
      const label =
        nameById.get(loc.propertyId) ||
        loc.propertyName ||
        (loc.plantCode ? `Plant ${loc.plantCode}` : null) ||
        (loc.companyCode ? `CoCd ${loc.companyCode}` : null);
      if (!label) continue;
      byId.set(loc.propertyId, label);
    }
    return [...byId.entries()]
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [locations, properties]);

  const filteredLocations = useMemo(
    () =>
      locations.filter(
        (loc) => !assignedIds.has(loc.id) && (!propertyFilter || loc.propertyId === propertyFilter),
      ),
    [locations, assignedIds, propertyFilter],
  );

  const searchHits = useMemo(() => {
    const q = outletSearch.trim().toUpperCase();
    if (q.length < 1) return [];
    return filteredLocations
      .filter((loc) =>
        `${loc.locationCode} ${loc.locationName} ${loc.propertyName ?? ""}`.toUpperCase().includes(q),
      )
      .slice(0, 10);
  }, [filteredLocations, outletSearch]);

  const addOutlet = (loc: SilaLocation) => {
    if (assignedIds.has(loc.id)) return;
    setDrafts((prev) => [
      ...prev,
      {
        id: loc.id,
        label: locationLabel(loc),
        menuPrice: "",
        posCode: primaryDetail?.posCode || "",
        posItem: primaryDetail?.posItem || "",
        currency: primaryDetail?.currency ?? null,
      },
    ]);
    setOutletSearch("");
  };

  const updateDraft = (id: string, patch: Partial<OutletDraft>) => {
    setDrafts((prev) => prev.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  };

  const removeOutlet = (id: string) => {
    setDrafts((prev) => prev.filter((row) => row.id !== id));
  };

  const save = async () => {
    if (!canManage || !targetIds.length) return;
    if (!drafts.length) {
      toastService.error("Select at least one outlet.");
      return;
    }
    for (const row of drafts) {
      const price = Number(row.menuPrice);
      if (row.menuPrice.trim() !== "" && (!Number.isFinite(price) || price < 0)) {
        toastService.error(`Enter a valid menu price for ${row.label}.`);
        return;
      }
    }
    setBusy(true);
    setError(null);
    try {
      const outletPrices: SilaRecipeOutletPriceWrite[] = drafts.map((row) => ({
        outletLocationId: row.id,
        menuPrice: row.menuPrice.trim() === "" ? 0 : Number(row.menuPrice),
        currency: row.currency,
        posCode: row.posCode.trim() || null,
        posItem: row.posItem.trim() || null,
      }));
      for (const id of targetIds) {
        const detail = id === primaryDetail?.id ? primaryDetail : await getRecipe(id);
        const payload = writeFromDetail(detail);
        await updateRecipe(id, { ...payload, outletPrices });
      }
      toastService.success(
        isBulk
          ? `Outlet assignment updated for ${targetIds.length} recipes.`
          : "Outlet assignment updated.",
      );
      onApplied?.();
      onClose();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Could not reassign outlets.";
      setError(message);
      toastService.error(message);
    } finally {
      setBusy(false);
    }
  };

  const subtitle = isBulk
    ? `${targetIds.length} recipes selected · shared POS code and menu price per outlet`
    : `${recipeName || primaryDetail?.name || "Recipe"} · set POS code and menu price per outlet`;

  return (
    <>
      <button type="button" className="sis-backdrop" aria-label="Close outlet reassignment" onClick={onClose} />
      <aside
        className="sis-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Reassign outlets"
        data-testid="recipe-outlet-reassign"
      >
        <div className="sis-drawer__head">
          <div>
            <h2>
              <Store size={18} aria-hidden style={{ verticalAlign: "-3px", marginRight: 6 }} />
              Reassign outlets
            </h2>
            <p>{subtitle}</p>
          </div>
          <button type="button" className="sila-btn sila-btn--ghost sila-btn--sm" onClick={onClose} aria-label="Close">
            <X size={16} aria-hidden />
          </button>
        </div>

        <div className="sis-drawer__body">
          {loading ? <Loader /> : null}
          {error ? <p className="sis-flags sis-flags--block">{error}</p> : null}

          {!loading && (primaryDetail || isBulk) ? (
            <>
              <div className="sis-section">
                <h3>Add outlet</h3>
                <div className="sis-search">
                  <label className="sis-line">
                    <span className="sis-meta">Property</span>
                    <select
                      className="sila-input"
                      value={propertyFilter}
                      data-testid="recipe-outlet-reassign-property"
                      disabled={!canManage || busy || !propertyOptions.length}
                      onChange={(event) => {
                        setPropertyFilter(event.target.value);
                        setOutletSearch("");
                      }}
                    >
                      <option value="">All properties</option>
                      {propertyOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="sis-line">
                    <span className="sis-meta">Kitchen / outlet</span>
                    <input
                      className="sila-input"
                      value={outletSearch}
                      placeholder={
                        propertyFilter
                          ? "Search outlet in selected property…"
                          : "Search outlet code or name…"
                      }
                      data-testid="recipe-outlet-reassign-search"
                      disabled={!canManage || busy}
                      onChange={(event) => setOutletSearch(event.target.value)}
                      autoComplete="off"
                    />
                  </label>
                  {outletSearch.trim() ? (
                    <div className="sis-search__results" role="listbox" aria-label="Matching outlets">
                      {searchHits.length === 0 ? (
                        <button type="button" disabled>
                          No matching outlets
                        </button>
                      ) : (
                        searchHits.map((loc) => (
                          <button
                            key={loc.id}
                            type="button"
                            role="option"
                            data-testid={`recipe-outlet-reassign-hit-${loc.id}`}
                            onClick={() => addOutlet(loc)}
                          >
                            <strong>{loc.locationName}</strong>
                            <span className="sis-meta">
                              {loc.locationCode}
                              {loc.propertyName ? ` · ${loc.propertyName}` : ""}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  ) : (
                    <p className="sis-meta">
                      {propertyFilter
                        ? "Filter is on — type to search kitchens / outlets in this property."
                        : "Pick a property (optional), then search kitchens / outlets."}
                    </p>
                  )}
                </div>
              </div>

              <div className="sis-section">
                <h3>Assigned outlets ({drafts.length})</h3>
                {drafts.length === 0 ? (
                  <p className="sis-meta">
                    {isBulk
                      ? "Add the outlets to apply across every selected recipe."
                      : "No outlets assigned yet."}
                  </p>
                ) : (
                  <div className="sis-ing-list">
                    {drafts.map((row) => (
                      <div
                        key={row.id}
                        className="sis-line"
                        style={{ borderBottom: "1px solid var(--sis-line)", paddingBottom: "0.65rem" }}
                        data-testid={`recipe-outlet-reassign-row-${row.id}`}
                      >
                        <strong>{row.label}</strong>
                        <div className="sis-impact" style={{ marginTop: "0.45rem" }}>
                          <label className="sis-line">
                            <span className="sis-meta">POS code</span>
                            <input
                              className="sila-input"
                              value={row.posCode}
                              placeholder="e.g. POS-BC-01"
                              disabled={!canManage || busy}
                              onChange={(event) =>
                                updateDraft(row.id, { posCode: event.target.value.toUpperCase() })
                              }
                              aria-label={`POS code for ${row.label}`}
                            />
                          </label>
                          <label className="sis-line">
                            <span className="sis-meta">Menu price</span>
                            <input
                              className="sila-input"
                              type="number"
                              min={0}
                              step="0.01"
                              value={row.menuPrice}
                              placeholder="0.00"
                              disabled={!canManage || busy}
                              onChange={(event) => updateDraft(row.id, { menuPrice: event.target.value })}
                              aria-label={`Menu price for ${row.label}`}
                            />
                          </label>
                        </div>
                        <button
                          type="button"
                          className="sila-btn sila-btn--ghost sila-btn--sm"
                          disabled={!canManage || busy || (!isBulk && drafts.length <= 1)}
                          onClick={() => removeOutlet(row.id)}
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : null}
        </div>

        <div className="sis-drawer__foot">
          <button type="button" className="sila-btn sila-btn--secondary" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            className="sila-btn sila-btn--primary"
            data-testid="recipe-outlet-reassign-save"
            disabled={!canManage || busy || loading || !drafts.length}
            onClick={() => void save()}
          >
            {busy
              ? "Saving…"
              : isBulk
                ? `Save for ${targetIds.length} recipes`
                : "Save assignment"}
          </button>
        </div>
      </aside>
    </>
  );
};

export default SilaRecipeOutletReassign;
