import React, { useEffect, useMemo, useState } from "react";
import { Modal, toastService } from "@vosox/shared-ui";
import {
  getMaterialLocations,
  setMaterialLocations,
  type SilaMaterial,
  type SilaMaterialLocation,
} from "../../../api/silaMe/silaInventoryApi";

interface SilaMaterialLocationsDialogProps {
  material: SilaMaterial;
  onClose: () => void;
  onSaved: () => void;
}

const plantOf = (location: SilaMaterialLocation): string => location.plantCode || "No plant";

/** Plants and storage locations a material is stocked at: multi-select by plant, by storage location or by code prefix. */
const SilaMaterialLocationsDialog: React.FC<SilaMaterialLocationsDialogProps> = ({ material, onClose, onSaved }) => {
  const [locations, setLocations] = useState<SilaMaterialLocation[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [plantFilter, setPlantFilter] = useState("");

  useEffect(() => {
    let active = true;
    getMaterialLocations(material.id)
      .then((rows) => {
        if (!active) return;
        setLocations(rows);
        setSelected(new Set(rows.filter((row) => row.assigned).map((row) => row.locationId)));
      })
      .catch((err: unknown) => active && setError(err instanceof Error ? err.message : "Could not load the locations."))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [material.id]);

  const plants = useMemo(() => Array.from(new Set(locations.map(plantOf))).sort(), [locations]);
  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return locations.filter(
      (row) =>
        (!plantFilter || plantOf(row) === plantFilter) &&
        (!term || row.locationCode.toLowerCase().includes(term) || row.locationName.toLowerCase().includes(term)),
    );
  }, [locations, plantFilter, search]);
  const groups = useMemo(() => {
    const map = new Map<string, SilaMaterialLocation[]>();
    visible.forEach((row) => map.set(plantOf(row), [...(map.get(plantOf(row)) ?? []), row]));
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [visible]);

  const toggle = (ids: string[], on: boolean) =>
    setSelected((current) => {
      const next = new Set(current);
      ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
      return next;
    });
  const lockedIds = useMemo(() => new Set(locations.filter((row) => row.assigned && row.onHandQty !== 0).map((row) => row.locationId)), [locations]);
  const removable = (ids: string[]) => ids.filter((id) => !lockedIds.has(id));

  const selectedPlants = useMemo(
    () => Array.from(new Set(locations.filter((row) => selected.has(row.locationId)).map(plantOf))).sort(),
    [locations, selected],
  );

  const handleSave = async () => {
    setSaving(true);
    try {
      await setMaterialLocations(material.id, Array.from(selected));
      toastService.success(`${material.materialCode} is stocked at ${selected.size} storage location(s).`);
      onSaved();
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Could not save the plants and storage locations.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      size="xl"
      headerProps={{ heading: "Plants & storage locations", subHeading: `${material.materialCode} · ${material.description}` }}
      footerProps={{
        secondaryButton: { text: "Cancel", variant: "secondary", onClick: onClose, disabled: saving },
        primaryButton: { text: "Save", onClick: handleSave, loading: saving, disabled: loading || !!error },
      }}
    >
      <div className="sinv-loc-dialog">
        {!material.isInventoryItem && (
          <div className="sila-alert sila-alert--warning" role="alert">
            Turn on Inventory item (Stock) in Edit before assigning storage locations.
          </div>
        )}
        {error && <div className="sila-alert sila-alert--danger" role="alert">{error}</div>}
        {loading && <p className="sinv-sub">Loading plants and storage locations...</p>}
        {!loading && !error && (
          <>
            <div className="sinv-loc-summary" aria-live="polite">
              <span className="sila-badge sila-badge--info">{selectedPlants.length} plant(s): {selectedPlants.join(", ") || "none"}</span>
              <span className="sila-badge sila-badge--success">{selected.size} storage location(s)</span>
            </div>
            <div className="sinv-loc-toolbar">
              <input
                className="sila-input"
                placeholder="Search code or name (e.g. FL, FJ)"
                aria-label="Search storage locations"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              <select className="sila-input" aria-label="Plant filter" value={plantFilter} onChange={(event) => setPlantFilter(event.target.value)}>
                <option value="">All plants</option>
                {plants.map((plant) => <option key={plant} value={plant}>{plant}</option>)}
              </select>
              <button type="button" className="sila-btn sila-btn--secondary sila-btn--sm" onClick={() => toggle(visible.map((row) => row.locationId), true)}>
                Select shown ({visible.length})
              </button>
              <button type="button" className="sila-btn sila-btn--secondary sila-btn--sm" onClick={() => toggle(removable(visible.map((row) => row.locationId)), false)}>
                Clear shown
              </button>
            </div>
            {groups.length === 0 && <p className="sinv-sub">No storage location matches.</p>}
            {groups.map(([plant, rows]) => {
              const ids = rows.map((row) => row.locationId);
              const count = ids.filter((id) => selected.has(id)).length;
              return (
                <fieldset key={plant} className="sinv-loc-plant">
                  <legend>
                    <label className="sinv-loc-check">
                      <input
                        type="checkbox"
                        checked={count === ids.length}
                        ref={(node) => {
                          if (node) node.indeterminate = count > 0 && count < ids.length;
                        }}
                        onChange={(event) => toggle(event.target.checked ? ids : removable(ids), event.target.checked)}
                        aria-label={`Plant ${plant}`}
                      />
                      <strong>Plant {plant}</strong>
                      <span className="sinv-sub">{count} of {ids.length}</span>
                    </label>
                  </legend>
                  <div className="sinv-loc-grid">
                    {rows.map((row) => (
                      <label key={row.locationId} className="sinv-loc-check sinv-loc-item" title={lockedIds.has(row.locationId) ? "Stock exists here; it cannot be removed" : undefined}>
                        <input
                          type="checkbox"
                          checked={selected.has(row.locationId)}
                          disabled={lockedIds.has(row.locationId) && selected.has(row.locationId)}
                          onChange={(event) => toggle([row.locationId], event.target.checked)}
                        />
                        <span>
                          <strong>{row.locationCode}</strong> {row.locationName}
                          <span className="sinv-sub">{row.locationType === "STORE" ? "Store" : "Outlet"}{row.onHandQty !== 0 ? ` · On hand ${row.onHandQty}` : ""}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              );
            })}
          </>
        )}
      </div>
    </Modal>
  );
};

export default SilaMaterialLocationsDialog;
