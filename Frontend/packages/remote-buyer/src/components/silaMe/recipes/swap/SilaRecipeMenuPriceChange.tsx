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

/** Swap-style drawer: select outlets, then edit menu price / POS only for those selected. */
const SilaRecipeMenuPriceChange: React.FC<SilaRecipeMenuPriceChangeProps> = ({
  recipeId,
  recipeName,
  canManage,
  onClose,
  onApplied,
}) => {
  const [detail, setDetail] = useState<SilaRecipeDetail | null>(null);
  const [rows, setRows] = useState<PriceDraft[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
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
      // Single outlet → auto-select; multiple → chef picks which to change.
      setSelectedIds(drafts.length === 1 ? [drafts[0].outletLocationId] : []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not load outlet prices.");
    } finally {
      setLoading(false);
    }
  }, [recipeId]);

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
    if (!detail || !canManage) return;
    if (!rows.length) {
      toastService.error("This recipe has no outlet assignments. Reassign outlets first.");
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
      // Keep unselected outlets at their original values; only rewrite selected ones.
      const selectedSet = new Set(selectedIds);
      const originalById = new Map(
        (detail.outletPrices || []).map((row) => [row.outletLocationId, row] as const),
      );
      const outletPrices: SilaRecipeOutletPriceWrite[] = rows.map((row) => {
        if (selectedSet.has(row.outletLocationId)) {
          return {
            outletLocationId: row.outletLocationId,
            menuPrice: Number(row.menuPrice),
            currency: row.currency,
            posCode: row.posCode.trim() || null,
            posItem: row.posItem.trim() || null,
          };
        }
        const original = originalById.get(row.outletLocationId);
        return {
          outletLocationId: row.outletLocationId,
          menuPrice: original?.menuPrice ?? 0,
          currency: original?.currency ?? row.currency,
          posCode: (original?.posCode ?? row.posCode.trim()) || null,
          posItem: (original?.posItem ?? row.posItem.trim()) || null,
        };
      });
      const payload = writeFromDetail(detail);
      await updateRecipe(recipeId, { ...payload, outletPrices });
      toastService.success(
        selectedIds.length === 1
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
            <p>
              {recipeName || detail?.name || "Recipe"} · select outlets, then set menu price and POS
            </p>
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
