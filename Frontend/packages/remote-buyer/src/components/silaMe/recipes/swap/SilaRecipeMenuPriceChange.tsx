import React, { useCallback, useEffect, useState } from "react";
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
  recipeId: string;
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
};

/** Swap-style drawer: edit per-outlet menu price / POS without leaving Recipe Studio. */
const SilaRecipeMenuPriceChange: React.FC<SilaRecipeMenuPriceChangeProps> = ({
  recipeId,
  recipeName,
  canManage,
  onClose,
  onApplied,
}) => {
  const [detail, setDetail] = useState<SilaRecipeDetail | null>(null);
  const [rows, setRows] = useState<PriceDraft[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const recipe = await getRecipe(recipeId);
      setDetail(recipe);
      const drafts = (recipe.outletPrices || []).map((row) => ({
        outletLocationId: row.outletLocationId,
        label: `${row.locationName || "Outlet"}${row.locationCode ? ` (${row.locationCode})` : ""}`,
        menuPrice: row.menuPrice != null ? String(row.menuPrice) : "",
        posCode: row.posCode || recipe.posCode || "",
        posItem: row.posItem || recipe.posItem || "",
        currency: row.currency ?? recipe.currency ?? null,
      }));
      setRows(drafts);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not load outlet prices.");
    } finally {
      setLoading(false);
    }
  }, [recipeId]);

  useEffect(() => {
    void load();
  }, [load]);

  const updateRow = (outletLocationId: string, patch: Partial<PriceDraft>) => {
    setRows((prev) => prev.map((row) => (row.outletLocationId === outletLocationId ? { ...row, ...patch } : row)));
  };

  const save = async () => {
    if (!detail || !canManage) return;
    if (!rows.length) {
      toastService.error("This recipe has no outlet assignments. Reassign outlets first.");
      return;
    }
    for (const row of rows) {
      const price = Number(row.menuPrice);
      if (!Number.isFinite(price) || price < 0) {
        toastService.error(`Enter a valid menu price for ${row.label}.`);
        return;
      }
    }
    setBusy(true);
    setError(null);
    try {
      const outletPrices: SilaRecipeOutletPriceWrite[] = rows.map((row) => ({
        outletLocationId: row.outletLocationId,
        menuPrice: Number(row.menuPrice),
        currency: row.currency,
        posCode: row.posCode.trim() || null,
        posItem: row.posItem.trim() || null,
      }));
      const payload = writeFromDetail(detail);
      await updateRecipe(recipeId, { ...payload, outletPrices });
      toastService.success("Outlet menu prices updated.");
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
            <p>{recipeName || detail?.name || "Recipe"} · set menu price and POS per outlet</p>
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

          {!loading &&
            rows.map((row) => (
              <div className="sis-section" key={row.outletLocationId}>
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
        </div>

        <div className="sis-drawer__foot">
          <button type="button" className="sila-btn sila-btn--secondary" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            className="sila-btn sila-btn--primary"
            data-testid="recipe-menu-price-change-save"
            disabled={!canManage || busy || loading || !rows.length}
            onClick={() => void save()}
          >
            {busy ? "Saving…" : "Save prices"}
          </button>
        </div>
      </aside>
    </>
  );
};

export default SilaRecipeMenuPriceChange;
