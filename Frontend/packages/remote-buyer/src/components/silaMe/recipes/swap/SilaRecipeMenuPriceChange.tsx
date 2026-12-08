import React, { useCallback, useEffect, useMemo, useState } from "react";
import { CircleDollarSign, X } from "lucide-react";
import { Loader, toastService } from "@vosox/shared-ui";
import {
  getRecipe,
  updateRecipe,
  type SilaRecipeDetail,
  type SilaRecipeOutletPriceWrite,
} from "../../../../api/silaMe/silaRecipeApi";
import { writeFromDetail } from "../recipeWriteModel";
import "./SilaSmartIngredientSwap.css";

export interface SilaRecipeMenuPriceChangeProps {
  /** Single-recipe shortcut (still supported). */
  recipeId?: string;
  /** One or more recipes to update together. */
  recipeIds?: string[];
  recipeName?: string;
  canManage: boolean;
  onClose: () => void;
  onApplied?: () => void;
}

type PriceDraft = {
  outletLocationId: string;
  label: string;
  menuPrice: string;
  posCode: string;
  posItem: string;
  currency: string | null;
  recipeCount: number;
};

const normalizeRecipeIds = (recipeId?: string, recipeIds?: string[]): string[] => {
  const fromList = (recipeIds || []).filter(Boolean);
  if (fromList.length) return [...new Set(fromList)];
  return recipeId ? [recipeId] : [];
};

/** Swap-style drawer: select outlets, then edit menu price / POS for one or many recipes. */
const SilaRecipeMenuPriceChange: React.FC<SilaRecipeMenuPriceChangeProps> = ({
  recipeId,
  recipeIds,
  recipeName,
  canManage,
  onClose,
  onApplied,
}) => {
  const targetIds = useMemo(() => normalizeRecipeIds(recipeId, recipeIds), [recipeId, recipeIds]);
  const isBulk = targetIds.length > 1;

  const [details, setDetails] = useState<SilaRecipeDetail[]>([]);
  const [rows, setRows] = useState<PriceDraft[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!targetIds.length) {
      setError("No recipes selected.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const loaded = await Promise.all(targetIds.map((id) => getRecipe(id)));
      setDetails(loaded);

      const byOutlet = new Map<string, PriceDraft>();
      for (const recipe of loaded) {
        for (const row of recipe.outletPrices || []) {
          const existing = byOutlet.get(row.outletLocationId);
          if (existing) {
            existing.recipeCount += 1;
            continue;
          }
          byOutlet.set(row.outletLocationId, {
            outletLocationId: row.outletLocationId,
            label: `${row.locationName || "Outlet"}${row.locationCode ? ` (${row.locationCode})` : ""}`,
            menuPrice: row.menuPrice != null ? String(row.menuPrice) : "",
            posCode: row.posCode || recipe.posCode || "",
            posItem: row.posItem || recipe.posItem || "",
            currency: row.currency ?? recipe.currency ?? null,
            recipeCount: 1,
          });
        }
      }
      const drafts = [...byOutlet.values()].sort((a, b) => a.label.localeCompare(b.label));
      setRows(drafts);
      setSelectedIds(drafts.length === 1 ? [drafts[0].outletLocationId] : []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not load outlet prices.");
    } finally {
      setLoading(false);
    }
  }, [targetIds]);

  useEffect(() => {
    void load();
  }, [load]);

  const selectedRows = useMemo(
    () => rows.filter((row) => selectedIds.includes(row.outletLocationId)),
    [rows, selectedIds],
  );

  const toggleSelected = (outletLocationId: string) => {
    setSelectedIds((prev) =>
      prev.includes(outletLocationId)
        ? prev.filter((id) => id !== outletLocationId)
        : [...prev, outletLocationId],
    );
  };

  const selectAll = () => setSelectedIds(rows.map((row) => row.outletLocationId));
  const clearSelected = () => setSelectedIds([]);

  const updateRow = (outletLocationId: string, patch: Partial<PriceDraft>) => {
    setRows((prev) => prev.map((row) => (row.outletLocationId === outletLocationId ? { ...row, ...patch } : row)));
  };

  const save = async () => {
    if (!canManage || !details.length) return;
    if (!rows.length) {
      toastService.error("Selected recipes have no outlet assignments. Reassign outlets first.");
      return;
    }
    if (!selectedIds.length) {
      toastService.error("Select at least one outlet to change price.");
      return;
    }
    for (const row of selectedRows) {
      const price = Number(row.menuPrice);
      if (!Number.isFinite(price) || price < 0) {
        toastService.error(`Enter a valid menu price for ${row.label}.`);
        return;
      }
    }
    setBusy(true);
    setError(null);
    try {
      const selectedSet = new Set(selectedIds);
      const patchByOutlet = new Map(
        selectedRows.map((row) => [
          row.outletLocationId,
          {
            menuPrice: Number(row.menuPrice),
            currency: row.currency,
            posCode: row.posCode.trim() || null,
            posItem: row.posItem.trim() || null,
          },
        ]),
      );

      let updatedRecipes = 0;
      for (const detail of details) {
        const existing = detail.outletPrices || [];
        if (!existing.length) continue;
        let touched = false;
        const outletPrices: SilaRecipeOutletPriceWrite[] = existing.map((row) => {
          const patch = patchByOutlet.get(row.outletLocationId);
          if (patch && selectedSet.has(row.outletLocationId)) {
            touched = true;
            return {
              outletLocationId: row.outletLocationId,
              menuPrice: patch.menuPrice,
              currency: patch.currency ?? row.currency,
              posCode: patch.posCode,
              posItem: patch.posItem,
            };
          }
          return {
            outletLocationId: row.outletLocationId,
            menuPrice: row.menuPrice ?? 0,
            currency: row.currency,
            posCode: row.posCode || null,
            posItem: row.posItem || null,
          };
        });
        if (!touched) continue;
        const payload = writeFromDetail(detail);
        await updateRecipe(detail.id, { ...payload, outletPrices });
        updatedRecipes += 1;
      }

      if (!updatedRecipes) {
        toastService.error("None of the selected recipes use those outlets.");
        return;
      }

      toastService.success(
        isBulk
          ? `Menu prices updated across ${updatedRecipes} recipes.`
          : selectedIds.length === 1
            ? "Outlet menu price updated."
            : `Menu prices updated for ${selectedIds.length} outlets.`,
      );
      onApplied?.();
      onClose();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Could not save price changes.";
      setError(message);
      toastService.error(message);
    } finally {
      setBusy(false);
    }
  };

  const subtitle = isBulk
    ? `${targetIds.length} recipes selected · pick shared outlets to update`
    : `${recipeName || details[0]?.name || "Recipe"} · select outlets, then set menu price and POS`;

  return (
    <>
      <button type="button" className="sis-backdrop" aria-label="Close price change" onClick={onClose} />
      <aside
        className="sis-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Change outlet prices"
        data-testid="recipe-menu-price-change"
      >
        <div className="sis-drawer__head">
          <div>
            <h2>
              <CircleDollarSign size={18} aria-hidden style={{ verticalAlign: "-3px", marginRight: 6 }} />
              Price change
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

          {!loading && !rows.length ? (
            <div className="sis-section">
              <p className="sis-meta">No outlet prices yet. Use Reassign outlets to assign kitchens first.</p>
            </div>
          ) : null}

          {!loading && rows.length > 0 ? (
            <div className="sis-section">
              <h3>Select outlets ({selectedIds.length}/{rows.length})</h3>
              {rows.length > 1 ? (
                <div style={{ display: "flex", gap: "0.45rem", marginBottom: "0.55rem" }}>
                  <button
                    type="button"
                    className="sila-btn sila-btn--ghost sila-btn--sm"
                    disabled={!canManage || busy}
                    onClick={selectAll}
                  >
                    Select all
                  </button>
                  <button
                    type="button"
                    className="sila-btn sila-btn--ghost sila-btn--sm"
                    disabled={!canManage || busy || !selectedIds.length}
                    onClick={clearSelected}
                  >
                    Clear
                  </button>
                </div>
              ) : null}
              <div className="sis-ing-list" role="group" aria-label="Outlets for price change">
                {rows.map((row) => {
                  const checked = selectedIds.includes(row.outletLocationId);
                  return (
                    <label
                      key={row.outletLocationId}
                      className={`sis-line${checked ? " is-on" : ""}`}
                      style={{
                        display: "grid",
                        gridTemplateColumns: "auto 1fr",
                        gap: "0.55rem",
                        alignItems: "start",
                        border: "1px solid var(--sis-line)",
                        borderRadius: "0.6rem",
                        padding: "0.55rem 0.65rem",
                        background: checked ? "var(--sis-light)" : "#fff",
                        cursor: canManage && !busy ? "pointer" : "default",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={!canManage || busy}
                        data-testid={`recipe-price-select-${row.outletLocationId}`}
                        onChange={() => toggleSelected(row.outletLocationId)}
                      />
                      <span>
                        <strong>{row.label}</strong>
                        <span className="sis-meta" style={{ display: "block" }}>
                          Current POS {row.posCode || "—"} · Price {row.menuPrice || "—"}
                          {isBulk ? ` · on ${row.recipeCount}/${targetIds.length} recipes` : ""}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          ) : null}

          {!loading &&
            selectedRows.map((row) => (
              <div className="sis-section" key={row.outletLocationId} data-testid={`recipe-price-edit-${row.outletLocationId}`}>
                <h3>{row.label}</h3>
                <div className="sis-impact">
                  <label className="sis-line">
                    <span className="sis-meta">Menu price</span>
                    <input
                      className="sila-input"
                      type="number"
                      min={0}
                      step="0.01"
                      value={row.menuPrice}
                      disabled={!canManage || busy}
                      onChange={(event) => updateRow(row.outletLocationId, { menuPrice: event.target.value })}
                      aria-label={`Menu price for ${row.label}`}
                    />
                  </label>
                  <label className="sis-line">
                    <span className="sis-meta">POS code</span>
                    <input
                      className="sila-input"
                      value={row.posCode}
                      disabled={!canManage || busy}
                      onChange={(event) =>
                        updateRow(row.outletLocationId, { posCode: event.target.value.toUpperCase() })
                      }
                      aria-label={`POS code for ${row.label}`}
                    />
                  </label>
                </div>
              </div>
            ))}

          {!loading && rows.length > 0 && !selectedRows.length ? (
            <div className="sis-section">
              <p className="sis-meta">Select one or more outlets above to edit menu price and POS.</p>
            </div>
          ) : null}
        </div>

        <div className="sis-drawer__foot">
          <button type="button" className="sila-btn sila-btn--secondary" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            className="sila-btn sila-btn--primary"
            data-testid="recipe-menu-price-change-save"
            disabled={!canManage || busy || loading || !selectedIds.length}
            onClick={() => void save()}
          >
            {busy
              ? "Saving…"
              : isBulk
                ? `Save for ${targetIds.length} recipes`
                : selectedIds.length > 1
                  ? `Save ${selectedIds.length} prices`
                  : "Save prices"}
          </button>
        </div>
      </aside>
    </>
  );
};

export default SilaRecipeMenuPriceChange;
