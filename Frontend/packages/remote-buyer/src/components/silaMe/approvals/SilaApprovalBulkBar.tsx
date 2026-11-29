import React from "react";
import { Check, UserRoundCog, X } from "lucide-react";

interface SilaApprovalBulkBarProps {
  selectedCount: number;
  totalCount: number;
  busy?: boolean;
  /** Reassigning is offered only for document types the server can hand to another approver. */
  canReassign?: boolean;
  onSelectAll: () => void;
  onClear: () => void;
  onApprove: () => void;
  onReject: () => void;
  onReassign?: () => void;
}

/** Toolbar over an approvals ledger: select all, then approve, reject or re-assign the selection. */
const SilaApprovalBulkBar: React.FC<SilaApprovalBulkBarProps> = ({
  selectedCount, totalCount, busy = false, canReassign = true, onSelectAll, onClear, onApprove, onReject, onReassign,
}) => {
  const none = selectedCount === 0;
  return (
    <div className={`lic-bulk${none ? "" : " is-active"}`} role="toolbar" aria-label="Approval actions" data-testid="approval-bulk-bar">
      <label className="lic-check">
        <input
          type="checkbox"
          checked={totalCount > 0 && selectedCount === totalCount}
          ref={(node) => {
            if (node) node.indeterminate = selectedCount > 0 && selectedCount < totalCount;
          }}
          disabled={totalCount === 0 || busy}
          onChange={(event) => (event.target.checked ? onSelectAll() : onClear())}
          aria-label="Select all on this page"
        />
        <span>{none ? `Select all (${totalCount})` : `${selectedCount} of ${totalCount} selected`}</span>
      </label>
      <div className="lic-bulk__actions">
        <button type="button" className="lic-btn lic-btn--green lic-btn--sm" disabled={none || busy} onClick={onApprove}>
          <Check size={14} aria-hidden /> Approve selected
        </button>
        <button type="button" className="lic-btn lic-btn--ghost lic-btn--sm lic-btn--danger" disabled={none || busy} onClick={onReject}>
          <X size={14} aria-hidden /> Reject selected
        </button>
        {canReassign && onReassign && (
          <button type="button" className="lic-btn lic-btn--ghost lic-btn--sm" disabled={none || busy} onClick={onReassign}>
            <UserRoundCog size={14} aria-hidden /> Re-assign approver
          </button>
        )}
        {!none && (
          <button type="button" className="lic-btn lic-btn--soft lic-btn--sm" disabled={busy} onClick={onClear}>Clear</button>
        )}
      </div>
    </div>
  );
};

export default SilaApprovalBulkBar;
