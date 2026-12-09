import React, { useCallback, useEffect, useMemo, useState } from "react";
import { toastService } from "@vosox/shared-ui";
import {
  createLiveStockCount,
  getMaterialLocations,
  type SilaMaterialLocation,
} from "../../../api/silaMe/silaInventoryApi";
import type { SilaMaterialDetail } from "../../../api/silaMe/silaMaterialsApi";

export type MaterialStockRow = {
  locationId: string;
  locationCode: string;
  locationName: string;
  plantCode: string;
  locationType?: string | null;
  onHandQty: number;
  draftQty: string;
  erpUnrestrictedQty?: number | null;
  stockFreshness?: string | null;
};

interface SilaMaterialStockByLocationPanelProps {
  materialId: string;
  materialCode: string;
  baseUom: string;
  canEdit: boolean;
  /** Optional ERP/ledger context from material detail. */
  detailInventory?: SilaMaterialDetail["inventory"];
  onSaved?: () => void;
}

const toDraft = (qty: number): string => String(qty);
const EMPTY_DETAIL_INVENTORY: NonNullable<SilaMaterialStockByLocationPanelProps["detailInventory"]> = [];

/** Editable stock availability by plant / storage location for Material Master open + Excel Inventory sheet. */
const SilaMaterialStockByLocationPanel: React.FC<SilaMaterialStockByLocationPanelProps> = ({
  materialId,
  materialCode,
  baseUom,
  canEdit,
  detailInventory = EMPTY_DETAIL_INVENTORY,
  onSaved,
}) => {
  const [rows, setRows] = useState<MaterialStockRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [plantFilter, setPlantFilter] = useState("");

  const erpByLocation = useMemo(() => {
    const map = new Map<string, SilaMaterialDetail["inventory"][number]>();
    detailInventory.forEach((row) => {
      if (row.inventoryLocationId) map.set(row.inventoryLocationId, row);
    });
    return map;
  }, [detailInventory]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const locations = await getMaterialLocations(materialId);
      const assigned = locations.filter((row: SilaMaterialLocation) => row.assigned);
      setRows(
        assigned.map((row) => {
          const erp = erpByLocation.get(row.locationId);
          return {
            locationId: row.locationId,
            locationCode: row.locationCode,
            locationName: row.locationName,
            plantCode: row.plantCode,
            locationType: row.locationType,
            onHandQty: row.onHandQty,
            draftQty: toDraft(row.onHandQty),
            erpUnrestrictedQty: erp?.erpUnrestrictedQty ?? null,
            stockFreshness: erp?.stockFreshness ?? null,
          };
        }),
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not load stock by location.");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [materialId, erpByLocation]);

  useEffect(() => {
    void load();
  }, [load]);

  const plants = useMemo(
    () => Array.from(new Set(rows.map((row) => row.plantCode).filter(Boolean))).sort(),
    [rows],
  );

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return rows.filter(
      (row) =>
        (!plantFilter || row.plantCode === plantFilter) &&
        (!term ||
          row.locationCode.toLowerCase().includes(term) ||
          row.locationName.toLowerCase().includes(term) ||
          row.plantCode.toLowerCase().includes(term)),
    );
  }, [rows, plantFilter, search]);

  const dirty = useMemo(
    () =>
      rows.filter((row) => {
        const next = Number(row.draftQty);
        return Number.isFinite(next) && Math.abs(next - row.onHandQty) >= 0.0001;
      }),
    [rows],
  );

  const patchDraft = (locationId: string, value: string) => {
    setRows((current) =>
      current.map((row) => (row.locationId === locationId ? { ...row, draftQty: value } : row)),
    );
  };

  const handleSave = async () => {
    if (!canEdit || dirty.length === 0) return;
    for (const row of dirty) {
      const next = Number(row.draftQty);
      if (!Number.isFinite(next) || next < 0) {
        toastService.error(`Enter zero or a positive quantity for ${row.locationCode}.`);
        return;
      }
    }
    setSaving(true);
    try {
      let posted = 0;
      for (const row of dirty) {
        const physicalQty = Number(row.draftQty);
        await createLiveStockCount({
          locationId: row.locationId,
          materialId,
          physicalQty,
          uom: baseUom,
          reason: `Material Master inventory update ${materialCode} @ ${row.locationCode}`,
        });
        posted += 1;
      }
      toastService.success(
        posted === 1
          ? `Stock updated at 1 location for ${materialCode}.`
          : `Stock updated at ${posted} locations for ${materialCode}.`,
      );
      await load();
      onSaved?.();
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Could not update stock.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <p className="sila-help" data-testid="material-inventory-loading">Loading stock by location…</p>;
  }
  if (error) {
    return (
      <div className="sila-alert sila-alert--danger" role="alert" data-testid="material-inventory-error">
        {error}
      </div>
    );
  }
  if (rows.length === 0) {
    return (
      <p className="sila-help" data-testid="material-inventory-empty">
        No storage locations are assigned yet. Use Plants &amp; storage locations (map pin) to assign stock points first.
      </p>
    );
  }

  return (
    <div className="smat-stock-panel" data-testid="material-inventory-tab">
      <p className="sila-help">
        On-hand is the SILA ledger balance by location. Saving posts a stock-count adjustment (surplus / shortage) for
        changed rows only. ERP unrestricted figures are comparison only.
      </p>
      <div className="sinv-loc-toolbar" style={{ marginBottom: 12 }}>
        <input
          className="sila-input"
          placeholder="Search plant, code or name"
          aria-label="Search stock locations"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <select
          className="sila-input"
          aria-label="Plant filter"
          value={plantFilter}
          onChange={(event) => setPlantFilter(event.target.value)}
        >
          <option value="">All plants</option>
          {plants.map((plant) => (
            <option key={plant} value={plant}>
              {plant}
            </option>
          ))}
        </select>
        {canEdit && (
          <button
            type="button"
            className="sila-btn sila-btn--primary sila-btn--sm"
            disabled={saving || dirty.length === 0}
            onClick={() => void handleSave()}
            data-testid="material-inventory-save"
          >
            {saving ? "Saving…" : dirty.length === 0 ? "No changes" : `Save ${dirty.length} change(s)`}
          </button>
        )}
        <button type="button" className="sila-btn sila-btn--secondary sila-btn--sm" disabled={saving} onClick={() => void load()}>
          Refresh
        </button>
      </div>
      <div className="sila-table-wrap">
        <table className="sila-table">
          <thead>
            <tr>
              <th>Plant</th>
              <th>Location</th>
              <th>Type</th>
              <th className="is-num">On hand ({baseUom})</th>
              <th className="is-num">ERP unrestricted</th>
              <th>Freshness</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr key={row.locationId}>
                <td>{row.plantCode || "—"}</td>
                <td>
                  <strong>{row.locationCode}</strong>
                  <div className="sila-help">{row.locationName}</div>
                </td>
                <td>{row.locationType === "STORE" ? "Store" : row.locationType === "OUTLET" ? "Outlet" : row.locationType || "—"}</td>
                <td className="is-num">
                  {canEdit ? (
                    <input
                      className="sila-input"
                      type="number"
                      min={0}
                      step="any"
                      aria-label={`On hand at ${row.locationCode}`}
                      value={row.draftQty}
                      disabled={saving}
                      onChange={(event) => patchDraft(row.locationId, event.target.value)}
                    />
                  ) : (
                    <span className="lic-mono">
                      {row.onHandQty} {baseUom}
                    </span>
                  )}
                </td>
                <td className="is-num lic-mono">{row.erpUnrestrictedQty ?? "—"}</td>
                <td>{row.stockFreshness || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default SilaMaterialStockByLocationPanel;
