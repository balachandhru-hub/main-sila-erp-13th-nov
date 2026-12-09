import React, { useEffect, useState } from "react";
import { EmptyState, Loader, Modal } from "@vosox/shared-ui";
import { getMaterialDetail, type SilaMaterialDetail } from "../../../api/silaMe/silaMaterialsApi";
import type { SilaMaterial } from "../../../api/silaMe/silaInventoryApi";
import { formatDateTime, formatPrice } from "./materialFormat";
import { resolveStudioKind, StudioCover } from "../recipes/recipeStudioVisuals";
import SilaMaterialStockByLocationPanel from "./SilaMaterialStockByLocationPanel";
import "../silaMeTheme.css";
import "./SilaMaterials.css";

export type MaterialDetailTab =
  | "inventory"
  | "general"
  | "plants"
  | "storage"
  | "uom"
  | "valuation"
  | "integration";

interface SilaMaterialDetailPanelProps {
  materialId: string;
  onClose: () => void;
  /** Defaults to Inventory so opening a material shows stock by location first. */
  initialTab?: MaterialDetailTab;
  canEditInventory?: boolean;
  /** List-row seed so Inventory still opens when the detail API is unavailable. */
  seed?: Pick<SilaMaterial, "materialCode" | "description" | "baseUom" | "materialGroup" | "productCategory" | "source">;
}

const TABS: Array<{ id: MaterialDetailTab; label: string }> = [
  { id: "inventory", label: "Inventory" },
  { id: "general", label: "General" },
  { id: "plants", label: "Plants" },
  { id: "storage", label: "Storage locations" },
  { id: "uom", label: "UOM" },
  { id: "valuation", label: "Valuation" },
  { id: "integration", label: "Integration" },
];

/** Catalog-oriented Material Master detail with Inventory tab (stock by location, editable when authorized). */
const SilaMaterialDetailPanel: React.FC<SilaMaterialDetailPanelProps> = ({
  materialId,
  onClose,
  initialTab = "inventory",
  canEditInventory = false,
  seed,
}) => {
  const [detail, setDetail] = useState<SilaMaterialDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<MaterialDetailTab>(initialTab);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    getMaterialDetail(materialId)
      .then((row) => {
        if (active) setDetail(row);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Could not load material detail.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [materialId, reloadKey]);

  const materialCode = detail?.materialCode || seed?.materialCode || "";
  const description = detail?.description || seed?.description || "";
  const baseUom = detail?.baseUom || seed?.baseUom || "";
  const materialGroup = detail?.materialGroup || seed?.materialGroup || null;
  const category = detail?.category || seed?.productCategory || null;
  const canShowInventory = !!materialCode && !!baseUom;
  const kind = resolveStudioKind(materialGroup, category, description, materialCode);

  return (
    <Modal
      isOpen
      onClose={onClose}
      size="xl"
      headerProps={{
        heading: materialCode || "Material detail",
        subHeading: description || "Plant, storage location, inventory and valuation",
      }}
      footerProps={{
        secondaryButton: { text: "Close", variant: "secondary", onClick: onClose },
      }}
    >
      <div className="sila-root sila-me smat-detail" data-testid="material-detail-panel">
        {loading && <Loader size={24} message="Loading material…" />}
        {!loading && error && !canShowInventory && (
          <EmptyState variant="error" title="Couldn't load detail" description={error} />
        )}
        {!loading && canShowInventory && (
          <>
            <div className="smat-detail-hero">
              <StudioCover kind={kind} title={description || materialCode} />
              <div>
                <p className="sila-help">General</p>
                <h3>{description || materialCode}</h3>
                <p className="sila-help">
                  {detail?.materialType || "Type —"} · {materialGroup || "Group —"} · {category || "Category —"}
                  {" · "}Base {baseUom} · Source {detail?.source || seed?.source || "—"}
                </p>
              </div>
            </div>

            {error && (
              <div className="sila-alert sila-alert--warning" role="status">
                Full material detail is unavailable ({error}). Inventory stock by location is still shown from assigned locations.
              </div>
            )}

            <div className="cs2-nav-tabs smat-detail-tabs" role="tablist" aria-label="Material detail" data-testid="material-detail-tabs">
              {TABS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === item.id}
                  className={`cs2-nav-tab${tab === item.id ? " is-active" : ""}`}
                  onClick={() => setTab(item.id)}
                  disabled={!detail && item.id !== "inventory"}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {tab === "inventory" && (
              <section className="sila-card">
                <div className="sila-card-header">
                  <h2 className="sila-card-title">Inventory · stock by location</h2>
                </div>
                <div className="sila-card-body">
                  <SilaMaterialStockByLocationPanel
                    materialId={materialId}
                    materialCode={materialCode}
                    baseUom={baseUom}
                    canEdit={canEditInventory}
                    detailInventory={detail?.inventory}
                    onSaved={() => setReloadKey((key) => key + 1)}
                  />
                </div>
              </section>
            )}

            {detail && tab === "general" && (
              <section className="sila-card">
                <div className="sila-card-header"><h2 className="sila-card-title">General</h2></div>
                <div className="sila-card-body smat-detail-grid">
                  <div><span className="sila-help">Material code</span><strong>{detail.materialCode}</strong></div>
                  <div><span className="sila-help">Description</span><strong>{detail.description || "—"}</strong></div>
                  <div><span className="sila-help">Base UOM</span><strong>{detail.baseUom}</strong></div>
                  <div><span className="sila-help">Source</span><strong>{detail.source || "—"}</strong></div>
                  <div><span className="sila-help">Group</span><strong>{detail.materialGroup || "—"}</strong></div>
                  <div><span className="sila-help">Category</span><strong>{detail.category || "—"}</strong></div>
                  <div><span className="sila-help">Type</span><strong>{detail.materialType || "—"}</strong></div>
                  <div><span className="sila-help">Company</span><strong>{detail.companyCode || "—"}</strong></div>
                </div>
              </section>
            )}

            {detail && tab === "plants" && (
              <section className="sila-card">
                <div className="sila-card-header"><h2 className="sila-card-title">Plant assignments</h2></div>
                <div className="sila-card-body">
                  {detail.plants.length === 0 ? (
                    <span className="sila-help">No plant assignments synced yet. Map Material.Plant on GET_MATERIAL and pull.</span>
                  ) : (
                    <div className="sila-table-wrap">
                      <table className="sila-table">
                        <thead>
                          <tr>
                            <th>Plant</th><th>Property</th><th>Status</th><th>Purchasing</th><th>MRP</th><th>Reorder</th><th>Safety</th><th>Synced</th>
                          </tr>
                        </thead>
                        <tbody>
                          {detail.plants.map((row) => (
                            <tr key={row.id}>
                              <td>{row.plantCode}</td>
                              <td>{row.propertyName || "—"}</td>
                              <td>{row.plantStatus || "—"}</td>
                              <td>{row.purchasingGroup || "—"}</td>
                              <td>{row.mrpType || "—"}</td>
                              <td>{row.reorderPoint ?? "—"}</td>
                              <td>{row.safetyStock ?? "—"}</td>
                              <td>{row.lastSyncedOn ? formatDateTime(row.lastSyncedOn) : "—"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </section>
            )}

            {detail && tab === "storage" && (
              <section className="sila-card">
                <div className="sila-card-header"><h2 className="sila-card-title">Storage locations</h2></div>
                <div className="sila-card-body">
                  {detail.storageLocations.length === 0 ? (
                    <span className="sila-help">No storage-location assignments synced. Unmapped SAP SLocs go to the exception worklist — locations are not auto-created.</span>
                  ) : (
                    <div className="sila-table-wrap">
                      <table className="sila-table">
                        <thead>
                          <tr>
                            <th>Plant</th><th>SAP SLoc</th><th>SILA location</th><th>Type</th><th>Status</th><th>Mapped</th>
                          </tr>
                        </thead>
                        <tbody>
                          {detail.storageLocations.map((row) => (
                            <tr key={row.id}>
                              <td>{row.plantCode}</td>
                              <td>{row.storageLocationCode}</td>
                              <td>{row.silaLocationName || "—"}</td>
                              <td>{row.silaLocationType || "—"}</td>
                              <td>{row.assignmentStatus || "—"}</td>
                              <td>{row.mapped ? "Yes" : "No"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </section>
            )}

            {detail && tab === "uom" && (
              <section className="sila-card">
                <div className="sila-card-header"><h2 className="sila-card-title">UOM</h2></div>
                <div className="sila-card-body">
                  <p className="sila-help">Base {detail.baseUom}. Conversions are material-specific.</p>
                  {detail.conversions.length === 0 ? (
                    <span className="sila-help">Base UOM only.</span>
                  ) : (
                    <ul className="srec-stack">
                      {detail.conversions.map((row) => (
                        <li key={`${row.fromUom}-${row.toUom}`}>1 {row.fromUom} = {row.factor} {row.toUom}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            )}

            {detail && tab === "valuation" && (
              <section className="sila-card">
                <div className="sila-card-header"><h2 className="sila-card-title">Valuation</h2></div>
                <div className="sila-card-body smat-detail-grid">
                  <div><span className="sila-help">Approved unit cost</span><strong>{formatPrice(detail.valuation.approvedUnitCost, detail.valuation.currency, detail.baseUom)}</strong></div>
                  <div><span className="sila-help">Standard</span><strong>{detail.valuation.standardPrice == null ? "—" : formatPrice(detail.valuation.standardPrice, detail.valuation.currency, detail.baseUom)}</strong></div>
                  <div><span className="sila-help">Moving average</span><strong>{detail.valuation.movingAveragePrice == null ? "—" : formatPrice(detail.valuation.movingAveragePrice, detail.valuation.currency, detail.baseUom)}</strong></div>
                  <div><span className="sila-help">Price control</span><strong>{detail.valuation.priceControl || "—"}</strong></div>
                  <div><span className="sila-help">Valuation class</span><strong>{detail.valuation.valuationClass || "—"}</strong></div>
                  <div><span className="sila-help">Valuation area</span><strong>{detail.valuation.valuationArea || "Not assumed = plant"}</strong></div>
                </div>
              </section>
            )}

            {detail && tab === "integration" && (
              <section className="sila-card">
                <div className="sila-card-header"><h2 className="sila-card-title">Integration status</h2></div>
                <div className="sila-card-body smat-detail-grid">
                  <div><span className="sila-help">Material sync</span><strong>{detail.integration.lastMaterialSync ? formatDateTime(detail.integration.lastMaterialSync) : "—"}</strong></div>
                  <div><span className="sila-help">Stock sync</span><strong>{detail.integration.lastStockSync ? formatDateTime(detail.integration.lastStockSync) : "—"}</strong></div>
                  <div><span className="sila-help">Valuation sync</span><strong>{detail.integration.lastValuationSync ? formatDateTime(detail.integration.lastValuationSync) : "—"}</strong></div>
                  <div><span className="sila-help">Source</span><strong>{detail.integration.sourceSystem || "—"}</strong></div>
                  <div><span className="sila-help">Open exceptions</span><strong>{detail.integration.openExceptions}</strong></div>
                </div>
                {detail.integration.exceptionMessages.length > 0 && (
                  <ul className="srec-stack">
                    {detail.integration.exceptionMessages.map((message) => <li key={message} className="sila-help">{message}</li>)}
                  </ul>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </Modal>
  );
};

export default SilaMaterialDetailPanel;
