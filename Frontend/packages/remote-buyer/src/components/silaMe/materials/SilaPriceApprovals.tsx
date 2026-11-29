import React, { useCallback, useEffect, useState } from "react";
import { Check, ChevronLeft, ChevronRight, CircleDollarSign, UserRoundCog, X } from "lucide-react";
import { EmptyState, Loader } from "@vosox/shared-ui";
import {
  decidePriceChange,
  getPriceApprovals,
  reassignApproval,
  type SilaPriceChange,
} from "../../../api/silaMe/silaMaterialsApi";
import SilaApprovalBulkBar from "../approvals/SilaApprovalBulkBar";
import SilaApprovalDialogs from "../approvals/SilaApprovalDialogs";
import { useApprovalActions } from "../approvals/useApprovalActions";
import { formatDate, formatDateTime, formatPrice } from "./materialFormat";
import "../silaMeTheme.css";
import "../inventory/SilaInventoryCommandCenter.css";
import "./SilaMaterials.css";

const PAGE_SIZE = 50;

const idOf = (row: SilaPriceChange) => row.id;
const labelOf = (row: SilaPriceChange) => `${row.requestNumber} · ${row.materialCode}`;

/** Material price changes waiting for the signed-in user's decision (APPROVE_SILA_PRICE). */
const SilaPriceApprovals: React.FC = () => {
  const [rows, setRows] = useState<SilaPriceChange[]>([]);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await getPriceApprovals(page * PAGE_SIZE, PAGE_SIZE));
    } catch (err: unknown) {
      setRows([]);
      setError(err instanceof Error ? err.message : "Could not load the price approvals.");
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    load();
  }, [load]);

  const actions = useApprovalActions<SilaPriceChange>({
    rows,
    idOf,
    labelOf,
    approve: (id, comment) => decidePriceChange(id, true, comment),
    reject: (id, comment) => decidePriceChange(id, false, comment),
    reassign: (id, approverId) => reassignApproval("MATERIAL_PRICE", id, approverId),
    reload: load,
  });

  const decide = (ids: string[], approve: boolean) => actions.setDialog({ kind: "decide", approve, ids });
  const reassign = (ids: string[]) => actions.setDialog({ kind: "reassign", ids });

  return (
    <div className="sila-me smat-page lic-page lic-appr" data-testid="price-approvals">
      <header className="lic-header">
        <div className="lic-brand">
          <span className="lic-logo" aria-hidden>S</span>
          <div>
            <p className="lic-eyebrow">Approvals</p>
            <h1>Price Approvals</h1>
          </div>
        </div>
      </header>

      <section className="lic-appr__list">
        {rows.length > 0 && (
          <SilaApprovalBulkBar
            selectedCount={actions.selectedIds.length}
            totalCount={rows.length}
            busy={loading}
            onSelectAll={actions.selectAll}
            onClear={actions.clear}
            onApprove={() => decide(actions.selectedIds, true)}
            onReject={() => decide(actions.selectedIds, false)}
            onReassign={() => reassign(actions.selectedIds)}
          />
        )}
        {loading ? (
          <Loader size={24} message="Loading price approvals..." />
        ) : error ? (
          <EmptyState
            variant="error"
            title="Couldn't load the price approvals"
            description={error}
            action={<button type="button" className="lic-btn lic-btn--ghost" onClick={load}>Try again</button>}
          />
        ) : rows.length === 0 ? (
          <EmptyState title={page > 0 ? "No more price changes" : "Nothing is waiting for you"} />
        ) : (
          <div className="lic-ledger">
            <table>
              <thead>
                <tr>
                  <th scope="col" className="lic-appr-col-check"><span className="sila-visually-hidden">Select</span></th>
                  <th scope="col">Request</th>
                  <th scope="col">Material</th>
                  <th scope="col" className="is-num">Approved price</th>
                  <th scope="col" className="is-num">New price</th>
                  <th scope="col">Effective from</th>
                  <th scope="col">Reason</th>
                  <th scope="col">Level</th>
                  <th scope="col" className="is-num lic-appr-col-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className={actions.selected.has(row.id) ? "is-selected" : ""}>
                    <td className="lic-appr-col-check">
                      <input
                        type="checkbox"
                        checked={actions.selected.has(row.id)}
                        onChange={() => actions.toggle(row.id)}
                        aria-label={`Select ${row.requestNumber}`}
                      />
                    </td>
                    <td>
                      <span className="lic-ledger__item">
                        <span className="lic-class-ico"><CircleDollarSign size={15} aria-hidden /></span>
                        <span>
                          <strong className="lic-mono">{row.requestNumber}</strong>
                          <small>{row.requestedByName || "—"} · {formatDateTime(row.requestedOn)}</small>
                        </span>
                      </span>
                    </td>
                    <td>
                      <strong className="lic-mono">{row.materialCode}</strong>
                      <small className="lic-appr-sub">{row.description}</small>
                      <small className="lic-appr-sub">{row.outletName ? `Outlet: ${row.outletName}` : "Default price (all outlets)"}</small>
                    </td>
                    <td className="is-num lic-mono">{formatPrice(row.currentUnitCost, row.currency, row.baseUom)}</td>
                    <td className="is-num lic-mono"><strong>{formatPrice(row.proposedUnitCost, row.currency, row.priceUom)}</strong></td>
                    <td>{formatDate(row.effectiveFrom)}</td>
                    <td className="lic-appr-reason">{row.reason}</td>
                    <td>{row.currentLevel ? <span className="lic-pill lic-pill--blue">{row.currentLevel} of {row.steps.length}</span> : "—"}</td>
                    <td className="is-num lic-appr-col-actions">
                      <span className="lic-mm-actions">
                        <button type="button" className="lic-icon-btn lic-icon-btn--ok" title="Approve" aria-label={`Approve ${row.requestNumber}`} onClick={() => decide([row.id], true)}>
                          <Check size={15} aria-hidden />
                        </button>
                        <button type="button" className="lic-icon-btn lic-icon-btn--bad" title="Reject" aria-label={`Reject ${row.requestNumber}`} onClick={() => decide([row.id], false)}>
                          <X size={15} aria-hidden />
                        </button>
                        <button type="button" className="lic-icon-btn" title="Re-assign approver" aria-label={`Re-assign ${row.requestNumber}`} onClick={() => reassign([row.id])}>
                          <UserRoundCog size={15} aria-hidden />
                        </button>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!error && (page > 0 || rows.length === PAGE_SIZE) && (
          <div className="lic-pager">
            <span>Page {page + 1}</span>
            <div className="lic-mm-pager__controls">
              <button type="button" className="lic-icon-btn" aria-label="Previous page" disabled={page === 0 || loading}
                onClick={() => setPage((current) => Math.max(0, current - 1))}>
                <ChevronLeft size={15} aria-hidden />
              </button>
              <button type="button" className="lic-icon-btn" aria-label="Next page" disabled={rows.length < PAGE_SIZE || loading}
                onClick={() => setPage((current) => current + 1)}>
                <ChevronRight size={15} aria-hidden />
              </button>
            </div>
          </div>
        )}
      </section>

      <SilaApprovalDialogs
        dialog={actions.dialog}
        noun="price change"
        referenceType="MATERIAL_PRICE"
        subjects={actions.subjects}
        onClose={() => actions.setDialog(null)}
        onDecide={actions.confirmDecision}
        onReassign={actions.confirmReassign}
      />
    </div>
  );
};

export default SilaPriceApprovals;
