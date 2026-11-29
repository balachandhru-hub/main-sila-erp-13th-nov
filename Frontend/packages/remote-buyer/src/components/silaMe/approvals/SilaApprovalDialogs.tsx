import React from "react";
import type { SilaReassignReference } from "../../../api/silaMe/silaMaterialsApi";
import SilaApprovalDecisionModal, { type ApprovalSubject } from "./SilaApprovalDecisionModal";
import SilaApprovalReassignModal from "./SilaApprovalReassignModal";
import type { ApprovalDialog } from "./useApprovalActions";

interface SilaApprovalDialogsProps {
  dialog: ApprovalDialog | null;
  noun: string;
  referenceType: SilaReassignReference;
  subjects: (ids: string[]) => ApprovalSubject[];
  onClose: () => void;
  onDecide: (comment: string) => Promise<void>;
  onReassign: (approverId: string) => Promise<void>;
}

const SilaApprovalDialogs: React.FC<SilaApprovalDialogsProps> = ({ dialog, noun, referenceType, subjects, onClose, onDecide, onReassign }) => {
  if (!dialog) return null;
  if (dialog.kind === "decide") {
    return <SilaApprovalDecisionModal approve={dialog.approve} noun={noun} subjects={subjects(dialog.ids)} onClose={onClose} onConfirm={onDecide} />;
  }
  return <SilaApprovalReassignModal referenceType={referenceType} noun={noun} subjects={subjects(dialog.ids)} onClose={onClose} onConfirm={onReassign} />;
};

export default SilaApprovalDialogs;
