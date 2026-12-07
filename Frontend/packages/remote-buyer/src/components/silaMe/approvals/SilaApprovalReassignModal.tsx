import React, { useEffect, useState } from "react";
import { Loader, Modal, toastService } from "@vosox/shared-ui";
import { getApprovalApprovers, type SilaApprover, type SilaReassignReference } from "../../../api/silaMe/silaMaterialsApi";
import type { ApprovalSubject } from "./SilaApprovalDecisionModal";

interface SilaApprovalReassignModalProps {
  referenceType: SilaReassignReference;
  noun: string;
  subjects: ApprovalSubject[];
  onClose: () => void;
  onConfirm: (approverId: string) => Promise<void>;
}

/** Picks the approver who takes over the current approval level of one or many documents. */
const SilaApprovalReassignModal: React.FC<SilaApprovalReassignModalProps> = ({ referenceType, noun, subjects, onClose, onConfirm }) => {
  const [approvers, setApprovers] = useState<SilaApprover[] | null>(null);
  const [approverId, setApproverId] = useState("");
  const [saving, setSaving] = useState(false);
  const many = subjects.length > 1;

  useEffect(() => {
    let active = true;
    getApprovalApprovers(referenceType)
      .then((rows) => active && setApprovers(rows))
      .catch((err: unknown) => {
        if (!active) return;
        setApprovers([]);
        toastService.error(err instanceof Error ? err.message : "Could not load the approvers.");
      });
    return () => {
      active = false;
    };
  }, [referenceType]);

  const close = () => {
    if (!saving) onClose();
  };

  const confirm = async () => {
    if (!approverId) {
      toastService.error("Choose the approver who takes over.");
      return;
    }
    setSaving(true);
    try {
      await onConfirm(approverId);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={close}
      size="md"
      headerProps={{
        heading: many ? `Re-assign ${subjects.length} ${noun}s` : `Re-assign ${subjects[0]?.label ?? noun}`,
        subHeading: "The new approver takes over the current approval level.",
      }}
      footerProps={{
        secondaryButton: { text: "Cancel", variant: "secondary", onClick: close, disabled: saving },
        primaryButton: { text: "Re-assign", onClick: confirm, loading: saving, disabled: !approverId },
      }}
    >
      <div className="sila-root sila-me smat-panel">
        {approvers === null ? (
          <Loader size={20} message="Loading approvers..." />
        ) : approvers.length === 0 ? (
          <p className="lic-subjects">No other approver is set up for this approval flow.</p>
        ) : (
          <div className="sila-field">
            <label className="sila-label" htmlFor="sila-reassign-approver">New approver *</label>
            <select id="sila-reassign-approver" className="sila-input" value={approverId} onChange={(event) => setApproverId(event.target.value)}>
              <option value="">Choose an approver</option>
              {approvers.map((approver) => (
                <option key={approver.userId} value={approver.userId}>
                  {approver.name}{approver.roleName ? ` · ${approver.roleName}` : ""}{approver.email ? ` (${approver.email})` : ""}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
    </Modal>
  );
};

export default SilaApprovalReassignModal;
