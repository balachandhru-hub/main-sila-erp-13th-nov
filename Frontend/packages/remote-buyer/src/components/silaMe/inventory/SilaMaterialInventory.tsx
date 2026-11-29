import React, { useCallback, useEffect, useState } from "react";
import { Search, X } from "lucide-react";
import { EmptyState, Loader } from "@vosox/shared-ui";
import { getMaterialsPage, SILA_PRICE_STATUSES, type SilaMaterial } from "../../../api/silaMe/silaInventoryApi";
import SilaMaterialDialog from "./SilaMaterialDialog";
import SilaMaterialLocationsDialog from "./SilaMaterialLocationsDialog";
import SilaMaterialPricePanel from "../materials/SilaMaterialPricePanel";
import SilaMaterialExcelPanel from "../materials/SilaMaterialExcelPanel";
import SilaMaterialErpPullPanel from "../materials/SilaMaterialErpPullPanel";
import SilaPriceStatusBadge from "../materials/SilaPriceStatusBadge";
import { codeLabel, formatPrice, priceStatusLabel, productTypeLabel } from "../materials/materialFormat";
import "../silaMeTheme.css";
import "./SilaInventory.css";
import "./SilaInventoryCommandCenter.css";

interface SilaMaterialInventoryProps {
  /** Edit inventory fields and UOM conversions (MANAGE_SILA_LOCATION). */
  canManage: boolean;
  /** Request price changes, import the material Excel file and pull materials from the ERP (MANAGE_SILA_MASTER_DATA). */
  canManageMasterData?: boolean;
}

const PAGE_SIZE = 25;

/** Item Master materials with their inventory fields, approved price and price status, and UOM conversions. */
const SilaMaterialInventory: React.FC<SilaMaterialInventoryProps> = ({ canManage, canManageMasterData = false }) => {
  const [search, setSearch] = useState("");
  const [inventoryOnly, setInventoryOnly] = useState(false);
  const [priceStatus, setPriceStatus] = useState("");
  const [pricing, setPricing] = useState<SilaMaterial | null>(null);
  const [page, setPage] = useState(0);
  const [materials, setMaterials] = useState<SilaMaterial[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [editing, setEditing] = useState<SilaMaterial | null>(null);
  const [locating, setLocating] = useState<SilaMaterial | null>(null);

  // Searches on the server, shortly after the user stops typing.
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    const timer = window.setTimeout(async () => {
      try {
        const rows = await getMaterialsPage(search, page * PAGE_SIZE, PAGE_SIZE, inventoryOnly, priceStatus);
        if (active) setMaterials(rows);
      } catch (err: unknown) {
        if (active) setError(err instanceof Error ? err.message : "Could not load the materials.");
      } finally {
        if (active) setLoading(false);
      }
    }, 300);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [search, inventoryOnly, priceStatus, page, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);
  const closeDialog = useCallback(() => setEditing(null), []);
  const closeLocations = useCallback(() => setLocating(null), []);
  const afterLocations = useCallback(() => {
    setLocating(null);
    reload();
  }, [reload]);
  const afterSave = useCallback(() => {
    setEditing(null);
    reload();
  }, [reload]);
  const closePricing = useCallback(() => setPricing(null), []);
  const afterPriceSubmit = useCallback(() => {
    setPricing(null);
    reload();
  }, [reload]);

  return (
    <div className="sila-me sinv-page lic-page lic-mm" data-testid="material-master">
      <header className="lic-header">
        <div className="lic-brand">
          <span className="lic-logo" aria-hidden>S</span>
          <div>
            <p className="lic-eyebrow">Inventory</p>
            <h1>Material Master</h1>
          </div>
        </div>
        <div className="lic-header__right">
          <SilaMaterialExcelPanel
            canImport={canManageMasterData}
            search={search}
            priceStatus={priceStatus}
            inventoryOnly={inventoryOnly}
            onImported={reload}
          />
        </div>
      </header>

      <section className="lic-omni lic-card lic-dash__control" aria-label="Search and filters">
        <div className="lic-omni__bar">
          <Search size={18} aria-hidden />
          <input
            id="sinv-mat-search"
            type="search"
            placeholder="Search code, description or barcode"
            aria-label="Search materials"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(0);
            }}
          />
        </div>
        <div className="lic-lens" role="group" aria-label="Material scope">
          {([[false, "All materials"], [true, "Inventory items"]] as const).map(([value, label]) => (
            <button
              key={label}
              type="button"
              className={inventoryOnly === value ? "is-on" : ""}
              aria-pressed={inventoryOnly === value}
              onClick={() => {
                setInventoryOnly(value);
                setPage(0);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="lic-chips" role="group" aria-label="Price status">
          {[["", "All prices"], ...SILA_PRICE_STATUSES.map((status) => [status, priceStatusLabel(status)])].map(([value, label]) => (
            <button
              key={value || "all"}
              type="button"
              className={`lic-chip${priceStatus === value ? " is-on" : ""}`}
              aria-pressed={priceStatus === value}
              onClick={() => {
                setPriceStatus(value);
                setPage(0);
              }}
            >
              {label}
            </button>
          ))}
          {(priceStatus || search || inventoryOnly) && (
            <button
              type="button"
              className="lic-chip lic-chip--reset"
              onClick={() => {
                setSearch("");
                setPriceStatus("");
                setInventoryOnly(false);
                setPage(0);
              }}
            >
              <X size={13} /> Reset
            </button>
          )}
        </div>
      </section>

      <section className="lic-mm__list">
        {loading ? (
          <Loader size={24} message="Loading materials..." />
        ) : error ? (
          <EmptyState
            variant="error"
            title="Couldn't load the materials"
            description={error}
            action={<button type="button" className="sila-btn sila-btn--secondary" onClick={reload}>Try again</button>}
          />
        ) : materials.length === 0 ? (
          <EmptyState title={page > 0 ? "No more materials" : "No materials found"} />
        ) : (
          <div className="lic-ledger lic-mm__ledger">
            <table>
              <thead>
                <tr>
                  <th scope="col">Material</th>
                  <th scope="col">Material group</th>
                  <th scope="col">Product category</th>
                  <th scope="col">Product type</th>
                  <th scope="col">Base UOM</th>
                  <th scope="col" className="is-num">Unit price</th>
                  <th scope="col">Price status</th>
                  <th scope="col">Barcode</th>
                  <th scope="col">Inventory</th>
                  <th scope="col">Plant / Storage location</th>
                  <th scope="col">Conversions</th>
                  <th scope="col">Valuation</th>
                  <th scope="col">Source</th>
                  <th scope="col"><span className="sila-visually-hidden">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {materials.map((material) => (
                  <tr key={material.id}>
                    <td>
                      <span className="sila-cell-strong">{material.materialCode}</span>
                      <span className="sinv-sub">{material.description}</span>
                    </td>
                    <td>{material.materialGroup || "—"}</td>
                    <td>{material.productCategory ? <span className="sila-badge sila-badge--info">{material.productCategory}</span> : "—"}</td>
                    <td>{productTypeLabel(material.productType)}</td>
                    <td>{material.baseUom}</td>
                    <td className="is-num">
                      {material.unitCost === null || material.unitCost === undefined
                        ? <span className="sila-me-flag sila-me-flag--bad">Price missing</span>
                        : formatPrice(material.unitCost, material.currency, material.approvedPriceUom || material.baseUom)}
                      {material.proposedUnitCost !== null && material.proposedUnitCost !== undefined && (
                        <span className="sinv-sub">
                          Proposed {formatPrice(material.proposedUnitCost, material.currency, material.proposedPriceUom || material.baseUom)}
                        </span>
                      )}
                    </td>
                    <td><SilaPriceStatusBadge status={material.priceStatus} /></td>
                    <td>{material.barcode || "—"}</td>
                    <td>
                      {material.isInventoryItem
                        ? <span className="sila-badge sila-badge--success">{codeLabel(material.inventoryType || "STOCK")}</span>
                        : <span className="sila-badge sila-badge--neutral">{material.inventoryType ? codeLabel(material.inventoryType) : "No"}</span>}
                      {(material.batchManaged || material.expiryManaged || material.serialManaged) && (
                        <span className="sinv-sub">
                          {[material.batchManaged && "Batch", material.expiryManaged && "Expiry", material.serialManaged && "Serial"]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      )}
                      {material.expiryManaged && <span className="sinv-sub">Shelf life {material.shelfLifeDays ?? "—"} days</span>}
                    </td>
                    <td>
                      {(material.storageLocations ?? []).length === 0 ? (
                        "—"
                      ) : (
                        <>
                          <span className="sinv-sub">Plant {(material.plants ?? []).join(", ")}</span>
                          <span className="sinv-chips">
                            {(material.storageLocations ?? []).slice(0, 6).map((location) => (
                              <span key={location.locationId} className="sinv-chip" title={`${location.locationName} (${location.plantCode})`}>{location.locationCode}</span>
                            ))}
                            {(material.storageLocations ?? []).length > 6 && (
                              <span className="sinv-chip">+{(material.storageLocations ?? []).length - 6}</span>
                            )}
                          </span>
                        </>
                      )}
                    </td>
                    <td>
                      {material.conversions.length === 0
                        ? "—"
                        : material.conversions.map((conversion) => (
                            <span key={`${conversion.fromUom}-${conversion.toUom}`} className="sinv-sub">
                              1 {conversion.fromUom} = {conversion.factor} {conversion.toUom}
                            </span>
                          ))}
                    </td>
                    <td>
                      {material.priceControl ? (material.priceControl === "S" ? "Standard price" : "Moving average") : "—"}
                      {material.valuationClass && <span className="sinv-sub">{material.valuationClass}</span>}
                      {material.companyCode && <span className="sinv-sub">Company {material.companyCode}</span>}
                    </td>
                    <td>
                      {material.source === "ERP" ? "ERP" : "Item Master"}
                      {material.updatedAt && <span className="sinv-sub">Updated {new Date(material.updatedAt).toLocaleDateString()}</span>}
                    </td>
                    <td className="sila-cell-actions">
                      <div className="sinv-inline">
                        <button
                          type="button"
                          className="lic-btn lic-btn--ghost lic-btn--sm"
                          aria-label={`Unit price of ${material.materialCode}`}
                          onClick={() => setPricing(material)}
                        >
                          {canManageMasterData ? "Update unit price" : "Price"}
                        </button>
                        {canManage && (
                          <button
                            type="button"
                            className="lic-btn lic-btn--ghost lic-btn--sm"
                            aria-label={`Edit ${material.materialCode}`}
                            onClick={() => setEditing(material)}
                          >
                            Edit
                          </button>
                        )}
                        {canManage && material.isInventoryItem && (
                          <button
                            type="button"
                            className="lic-btn lic-btn--ghost lic-btn--sm"
                            aria-label={`Plants and storage locations of ${material.materialCode}`}
                            onClick={() => setLocating(material)}
                          >
                            Plants &amp; locations
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!error && (page > 0 || materials.length === PAGE_SIZE) && (
          <div className="lic-pager">
            <span>Page {page + 1}</span>
            <div className="sinv-inline">
              <button
                type="button"
                className="lic-btn lic-btn--ghost lic-btn--sm"
                disabled={page === 0 || loading}
                onClick={() => setPage((current) => Math.max(0, current - 1))}
              >
                Previous
              </button>
              <button
                type="button"
                className="lic-btn lic-btn--ghost lic-btn--sm"
                disabled={materials.length < PAGE_SIZE || loading}
                onClick={() => setPage((current) => current + 1)}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>

      {canManageMasterData && <SilaMaterialErpPullPanel onPulled={reload} />}

      {locating && <SilaMaterialLocationsDialog material={locating} onClose={closeLocations} onSaved={afterLocations} />}
      {editing && <SilaMaterialDialog material={editing} onClose={closeDialog} onSaved={afterSave} />}
      {pricing && (
        <SilaMaterialPricePanel
          material={pricing}
          canRequest={canManageMasterData}
          onClose={closePricing}
          onSubmitted={afterPriceSubmit}
        />
      )}
    </div>
  );
};

export default SilaMaterialInventory;
