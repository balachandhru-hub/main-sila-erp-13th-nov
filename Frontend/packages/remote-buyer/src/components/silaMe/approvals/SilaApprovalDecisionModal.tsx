import React, { useState } from "react";
import { Modal, toastService } from "@vosox/shared-ui";

export interface ApprovalSubject {
  id: string;
  label: string;
}

interface SilaApprovalDecisionModalProps {
  approve: boolean;
  /** What is being decided, e.g. "price change" or "recipe". */
  noun: string;
  subjects: ApprovalSubject[];
  onClose: () => void;
  /** Runs the decision for every subject; the modal stays open and busy until it settles. */
  onConfirm: (comment: string) => Promise<void>;
}

/** One comment for one or many approvals. A reason is required to reject. */
const SilaApprovalDecisionModal: React.FC<SilaApprovalDecisionModalProps> = ({ approve, noun, subjects, onClose, onConfirm }) => {
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);
  const many = subjects.length > 1;
  const verb = approve ? "Approve" : "Reject";

  const close = () => {
    if (!saving) onClose();
  };

  const confirm = async () => {
    if (!approve && !comment.trim()) {
      toastService.error(`Enter why you reject ${many ? `these ${noun}s` : `the ${noun}`}.`);
      return;
    }
    setSaving(true);
    try {
      await onConfirm(comment);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={close}
      size="md"
      variant={approve ? "default" : "danger"}
      headerProps={{
        heading: many ? `${verb} ${subjects.length} ${noun}s` : `${verb} ${subjects[0]?.label ?? noun}`,
        subHeading: many ? "The same comment is recorded on each." : undefined,
      }}
      footerProps={{
        secondaryButton: { text: "Cancel", variant: "secondary", onClick: close, disabled: saving },
        primaryButton: { text: many ? `${verb} ${subjects.length}` : verb, onClick: confirm, loading: saving },
      }}
    >
      <div className="sila-root sila-me smat-panel">
        {many && (
          <ul className="lic-subjects">
            {subjects.slice(0, 8).map((subject) => <li key={subject.id}>{subject.label}</li>)}
            {subjects.length > 8 && <li>+{subjects.length - 8} more</li>}
          </ul>
        )}
        <div className="sila-field">
          <label className="sila-label" htmlFor="sila-approval-comment">Comment{approve ? "" : " *"}</label>
          <textarea id="sila-approval-comment" className="sila-input" rows={3} maxLength={500} value={comment}
            onChange={(event) => setComment(event.target.value)} />
        </div>
      </div>
    </Modal>
  );
};

export default SilaApprovalDecisionModal;
