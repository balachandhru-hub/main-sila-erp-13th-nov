import React, { useCallback, useEffect, useState } from "react";
import { EmptyState, Loader, Modal, PageHeader, toastService } from "@vosox/shared-ui";
import { formatQty, getMyLocations, type SilaLocation } from "../../../api/silaMe/silaInventoryApi";
import SilaSearchableSelect from "../SilaSearchableSelect";
import {
  SILA_ADJUSTMENT_TYPES,
  getAdjustment,
  getAdjustments,
  reverseAdjustment,
  type SilaAdjustmentDetail,
  type SilaAdjustmentListItem,
} from "../../../api/silaMe/silaMovementsApi";
import { formatDateTime } from "../../cart/lineFormat";
import SilaDocLink from "../SilaDocLink";
import SilaAdjustmentForm from "./SilaAdjustmentForm";
import PostingDocActions, { PostingModalHeader } from "../shared/PostingDocActions";
import { adjustmentDocument } from "../shared/postingDocBuilders";
import { EvidenceGallery } from "../shared/EvidencePicker";
import SilaTxnErpHistory from "./SilaTxnErpHistory";
import { movementLabel } from "./movementFormat";
import "../silaMeTheme.css";
import "./SilaMovements.css";

interface SilaStockAdjustmentsProps {
  /** Opens this adjustment when Inventory Transactions deep-links an ADJ / IT ledger row. */
  initialAdjustmentId?: string | null;
  onOpenProduct?: (code: string) => void;
  onOpenLocation?: (query: string) => void;
}

interface AdjustmentDialogProps {
  adjustmentId: string;
  onClose: () => void;
  onOpenProduct?: (code: string) => void;
}

const AdjustmentDialog: React.FC<AdjustmentDialogProps> = ({ adjustmentId, onClose, onOpenProduct }) => {
  const [adjustment, setAdjustment] = useState<SilaAdjustmentDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [reversing, setReversing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setAdjustment(await getAdjustment(adjustmentId));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not load the stock adjustment.");
    } finally {
      setLoading(false);
    }
  }, [adjustmentId]);

  useEffect(() => {
    load();
  }, [load]);

  const events = adjustment?.events ?? [];
  const alreadyReversed = events.some((event) => (event.action ?? "").toUpperCase() === "REVERSE");
  const canReverse = Boolean(adjustment) && !alreadyReversed;

  const onReverse = async () => {
    if (!adjustment || reversing) return;
    setReversing(true);
    try {
      await reverseAdjustment(adjustment.id, { reason: `Reverse ${adjustment.adjustmentNumber}` });
      toastService.success("Adjustment reverse posted.");
      await load();
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Could not reverse the adjustment.");
    } finally {
      setReversing(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      size="lg"
      headerProps={{
        customHeader: (
          <PostingModalHeader
            heading={adjustment ? `Adjustment ${adjustment.adjustmentNumber}` : "Stock adjustment"}
            subHeading={adjustment ? `${movementLabel(adjustment.adjustmentType)} · ${adjustment.locationName ?? "—"}` : undefined}
            actions={adjustment ? <PostingDocActions build={() => adjustmentDocument(adjustment)} excel /> : undefined}
          />
        ),
      }}
      footerProps={{
        secondaryButton: { text: "Close", onClick: onClose },
        ...(canReverse
          ? {
              primaryButton: {
                text: reversing ? "Reversing..." : "Reverse",
                onClick: onReverse,
                disabled: reversing,
              },
            }
          : {}),
      }}
    >
      <div className="sila-root sila-me smov-dialog">
        {loading ? (
          <Loader size={24} message="Loading stock adjustment..." />
        ) : error || !adjustment ? (
          <EmptyState
            variant="error"
            title="Couldn't load the stock adjustment"
            description={error ?? undefined}
            action={<button type="button" className="sila-btn sila-btn--secondary" onClick={load}>Try again</button>}
          />
        ) : (
          <>
            <dl className="sila-meta-grid">
              <div className="sila-meta-item">
                <dt className="sila-meta-label">Posted by</dt>
                <dd className="sila-meta-value">{adjustment.postedByName || adjustment.postedBy}</dd>
              </div>
              <div className="sila-meta-item">
                <dt className="sila-meta-label">Posted on</dt>
                <dd className="sila-meta-value">{formatDateTime(adjustment.postedOn)}</dd>
              </div>
              <div className="sila-meta-item">
                <dt className="sila-meta-label">Reason</dt>
                <dd className="sila-meta-value">{adjustment.reason || "—"}</dd>
              </div>
              {adjustment.erpReference && (
                <div className="sila-meta-item">
                  <dt className="sila-meta-label">ERP ID</dt>
                  <dd className="sila-meta-value">{adjustment.erpReference}</dd>
                </div>
              )}
              {adjustment.erpStatus && (
                <div className="sila-meta-item">
                  <dt className="sila-meta-label">ERP status</dt>
                  <dd className="sila-meta-value">{movementLabel(adjustment.erpStatus)}</dd>
                </div>
              )}
            </dl>
            <SilaTxnErpHistory
              erpStatus={adjustment.erpStatus}
              erpReference={adjustment.erpReference}
              events={events}
            />
            <div className="sila-table-wrap">
              <table className="sila-table">
                <thead>
                  <tr>
                    <th scope="col">Material</th>
                    <th scope="col" className="smov-num">Quantity</th>
                    <th scope="col">Unit</th>
                    <th scope="col" className="smov-num">Base quantity</th>
                    <th scope="col" className="smov-num">Unit cost</th>
                  </tr>
                </thead>
                <tbody>
                  {adjustment.items.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <span className="sila-cell-strong">
                          {onOpenProduct ? (
                            <SilaDocLink
                              label={item.materialCode}
                              verb="Open product"
                              onOpen={() => onOpenProduct(item.materialCode)}
                            />
                          ) : (
                            item.materialCode
                          )}
                        </span>
                        <span className="smov-sub">{item.materialName}</span>
                      </td>
                      <td className="smov-num">{formatQty(item.quantity)}</td>
                      <td>{item.uom}</td>
                      <td className="smov-num">{formatQty(item.baseQuantity)}</td>
                      <td className="smov-num">{formatQty(item.unitCost)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <EvidenceGallery referenceType="ADJUSTMENT" referenceId={adjustment.id} />
            {canReverse && (
              <div className="sila-btn-group smov-actions">
                <button
                  type="button"
                  className="sila-btn sila-btn--danger"
                  disabled={reversing}
                  onClick={() => void onReverse()}
                >
                  {reversing ? "Reversing..." : "Reverse"}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  );
};

/** Opening stock, waste / damage / breakage / spoilage / expired and manual stock adjustments. */
const SilaStockAdjustments: React.FC<SilaStockAdjustmentsProps> = ({
  initialAdjustmentId = null,
  onOpenProduct,
  onOpenLocation,
}) => {
  const [rows, setRows] = useState<SilaAdjustmentListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [locations, setLocations] = useState<SilaLocation[]>([]);
  const [locationsError, setLocationsError] = useState<string | null>(null);
  const [locationFilter, setLocationFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [openId, setOpenId] = useState<string | null>(initialAdjustmentId);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await getAdjustments({ locationId: locationFilter, type: typeFilter }));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not load the stock adjustments.");
    } finally {
      setLoading(false);
    }
  }, [locationFilter, typeFilter]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (initialAdjustmentId) setOpenId(initialAdjustmentId);
  }, [initialAdjustmentId]);

  useEffect(() => {
    let active = true;
    getMyLocations()
      .then((mine) => {
        if (active) setLocations(mine);
      })
      .catch((err: unknown) => {
        if (active) setLocationsError(err instanceof Error ? err.message : "Could not load the locations.");
      });
    return () => {
      active = false;
    };
  }, []);

  const closeForm = useCallback(() => setFormOpen(false), []);
  const closeDetail = useCallback(() => setOpenId(null), []);

  return (
    <div className="sila-me smov-page">
      <PageHeader
        className="pud-page-header"
        title="Stock adjustments"
        actions={
          <button
            type="button"
            className="sila-btn sila-btn--primary"
            disabled={Boolean(locationsError) || locations.length === 0}
            onClick={() => setFormOpen(true)}
          >
            New adjustment
          </button>
        }
      />

      {locationsError && (
        <div className="sila-alert sila-alert--warning" role="alert">
          New adjustments are unavailable: {locationsError}
        </div>
      )}

      <section className="sila-card">
        <div className="smov-filters">
          <SilaSearchableSelect
            label="Location"
            placeholder="All my locations"
            value={locationFilter}
            options={locations.map((location) => ({ value: location.id, label: location.locationName }))}
            onChange={setLocationFilter}
          />
          <div className="sila-field">
            <label className="sila-label" htmlFor="smov-adj-filter-type">Type</label>
            <select
              id="smov-adj-filter-type"
              className="sila-select"
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value)}
            >
              <option value="">All types</option>
              {SILA_ADJUSTMENT_TYPES.map((item) => (
                <option key={item} value={item}>{movementLabel(item)}</option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <Loader size={24} message="Loading stock adjustments..." />
        ) : error ? (
          <EmptyState
            variant="error"
            title="Couldn't load the stock adjustments"
            description={error}
            action={<button type="button" className="sila-btn sila-btn--secondary" onClick={load}>Try again</button>}
          />
        ) : rows.length === 0 ? (
          <EmptyState title="No stock adjustments" description="Posted adjustments of your locations appear here." />
        ) : (
          <div className="sila-table-wrap">
            <table className="sila-table">
              <thead>
                <tr>
                  <th scope="col">Adjustment</th>
                  <th scope="col">Type</th>
                  <th scope="col">Location</th>
                  <th scope="col">Reason</th>
                  <th scope="col" className="smov-num">Lines</th>
                  <th scope="col">Posted</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    key={row.id}
                    className="sila-row-open"
                    onClick={() => setOpenId(row.id)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setOpenId(row.id);
                      }
                    }}
                    tabIndex={0}
                    role="link"
                    aria-label={`Open ${row.adjustmentNumber}`}
                  >
                    <td className="sila-cell-strong">
                      <SilaDocLink label={row.adjustmentNumber} onOpen={() => setOpenId(row.id)} />
                    </td>
                    <td>{movementLabel(row.adjustmentType)}</td>
                    <td>
                      {row.locationName && onOpenLocation ? (
                        <SilaDocLink
                          label={row.locationName}
                          verb="Open location"
                          onOpen={() => onOpenLocation(row.locationName!)}
                        />
                      ) : (
                        row.locationName || "—"
                      )}
                    </td>
                    <td>{row.reason || "—"}</td>
                    <td className="smov-num">{row.lineCount}</td>
                    <td>
                      {formatDateTime(row.postedOn)}
                      <span className="smov-sub">{row.postedByName || row.postedBy}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {formOpen && (
        <SilaAdjustmentForm
          locations={locations}
          onClose={closeForm}
          onCreated={() => {
            setFormOpen(false);
            load();
          }}
        />
      )}
      {openId && <AdjustmentDialog adjustmentId={openId} onClose={closeDetail} onOpenProduct={onOpenProduct} />}
    </div>
  );
};

export default SilaStockAdjustments;
