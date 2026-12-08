import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Store, X } from "lucide-react";
import { Loader, toastService } from "@vosox/shared-ui";
import { getLocations, type SilaLocation } from "../../../../api/silaMe/silaInventoryApi";
import {
  getRecipe,
  updateRecipe,
  type SilaRecipeDetail,
  type SilaRecipeOutletPriceWrite,
} from "../../../../api/silaMe/silaRecipeApi";
import { writeFromDetail } from "../recipeWriteModel";
import "./SilaSmartIngredientSwap.css";

export interface SilaRecipeOutletReassignProps {
  recipeId: string;
  recipeName?: string;
  canManage: boolean;
  onClose: () => void;
  onApplied?: () => void;
}

const isAssignableLocation = (loc: SilaLocation): boolean => {
  const type = (loc.locationType || "").toUpperCase();
  return type.includes("OUTLET") || type.includes("STORE") || type.includes("KITCHEN") || type.includes("BAR");
};

/** Swap-style drawer: reassign a recipe's outlet assignments to other kitchens/outlets. */
const SilaRecipeOutletReassign: React.FC<SilaRecipeOutletReassignProps> = ({
  recipeId,
  recipeName,
  canManage,
  onClose,
  onApplied,
}) => {
  const [detail, setDetail] = useState<SilaRecipeDetail | null>(null);
  const [locations, setLocations] = useState<SilaLocation[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [addId, setAddId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [recipe, locs] = await Promise.all([getRecipe(recipeId), getLocations("ACTIVE")]);
      setDetail(recipe);
      const assignable = locs.filter(isAssignableLocation);
      setLocations(assignable.length ? assignable : locs);
      const current = (recipe.outletPrices || []).map((row) => row.outletLocationId).filter(Boolean);
      setSelectedIds(current);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not load recipe outlets.");
    } finally {
      setLoading(false);
    }
  }, [recipeId]);

  useEffect(() => {
    void load();
  }, [load]);

  const selectedRows = useMemo(() => {
    return selectedIds.map((id) => {
      const loc = locations.find((row) => row.id === id);
      const existing = detail?.outletPrices?.find((row) => row.outletLocationId === id);
      return {
        id,
        label: loc ? `${loc.locationName} (${loc.locationCode})` : existing?.locationName || id,
        menuPrice: existing?.menuPrice ?? 0,
        posCode: existing?.posCode ?? detail?.posCode ?? "",
        posItem: existing?.posItem ?? detail?.posItem ?? "",
        currency: existing?.currency ?? detail?.currency ?? null,
      };
    });
  }, [selectedIds, locations, detail]);

  const availableToAdd = useMemo(
    () => locations.filter((loc) => !selectedIds.includes(loc.id)),
    [locations, selectedIds],
  );

  const addOutlet = (id: string) => {
    if (!id || selectedIds.includes(id)) return;
    setSelectedIds((prev) => [...prev, id]);
    setAddId("");
  };

  const removeOutlet = (id: string) => {
    setSelectedIds((prev) => prev.filter((row) => row !== id));
  };

  const save = async () => {
    if (!detail || !canManage) return;
    if (!selectedIds.length) {
      toastService.error("Select at least one outlet.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const outletPrices: SilaRecipeOutletPriceWrite[] = selectedRows.map((row) => ({
        outletLocationId: row.id,
        menuPrice: Number.isFinite(row.menuPrice) ? row.menuPrice : 0,
        currency: row.currency,
        posCode: row.posCode || null,
        posItem: row.posItem || null,
      }));
      const payload = writeFromDetail(detail);
      await updateRecipe(recipeId, { ...payload, outletPrices });
      toastService.success("Outlet assignment updated.");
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
            <p>{recipeName || detail?.name || "Recipe"} · keep POS/price per outlet or add new kitchens</p>
          </div>
          <button type="button" className="sila-btn sila-btn--ghost sila-btn--sm" onClick={onClose} aria-label="Close">
            <X size={16} aria-hidden />
          </button>
        </div>

        <div className="sis-drawer__body">
          {loading ? <Loader /> : null}
          {error ? <p className="sis-flags sis-flags--block">{error}</p> : null}

          {!loading && detail ? (
            <>
              <div className="sis-section">
                <h3>Add outlet</h3>
                <label className="sis-line">
                  <span className="sis-meta">Kitchen / outlet</span>
                  <select
                    className="sila-input"
                    value={addId}
                    data-testid="recipe-outlet-reassign-add"
                    onChange={(event) => {
                      const next = event.target.value;
                      setAddId(next);
                      addOutlet(next);
                    }}
                    disabled={!canManage || busy}
                  >
                    <option value="">Select outlet to assign…</option>
                    {availableToAdd.map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.locationName} ({loc.locationCode})
                        {loc.propertyName ? ` · ${loc.propertyName}` : ""}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="sis-section">
                <h3>Assigned outlets ({selectedRows.length})</h3>
                {selectedRows.length === 0 ? (
                  <p className="sis-meta">No outlets assigned yet.</p>
                ) : (
                  <div className="sis-ing-list">
                    {selectedRows.map((row) => (
                      <div key={row.id} className="sis-line" style={{ borderBottom: "1px solid var(--sis-line)", paddingBottom: "0.55rem" }}>
                        <strong>{row.label}</strong>
                        <span className="sis-meta">
                          POS {row.posCode || "—"} · Price {row.menuPrice || 0}
                        </span>
                        <button
                          type="button"
                          className="sila-btn sila-btn--ghost sila-btn--sm"
                          disabled={!canManage || busy || selectedRows.length <= 1}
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
            disabled={!canManage || busy || loading || !selectedIds.length}
            onClick={() => void save()}
          >
            {busy ? "Saving…" : "Save assignment"}
          </button>
        </div>
      </aside>
    </>
  );
};

export default SilaRecipeOutletReassign;
