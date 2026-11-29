import { useCallback, useState } from "react";
import { toastService } from "@vosox/shared-ui";
import { bulkSummary, runBulk, toggleId, allSelected } from "./approvalBulk";
import type { ApprovalSubject } from "./SilaApprovalDecisionModal";

export type ApprovalDialog =
  | { kind: "decide"; approve: boolean; ids: string[] }
  | { kind: "reassign"; ids: string[] };

interface Options<T> {
  rows: T[];
  idOf: (row: T) => string;
  labelOf: (row: T) => string;
  approve: (id: string, comment: string) => Promise<unknown>;
  reject: (id: string, comment: string) => Promise<unknown>;
  reassign: (id: string, approverId: string) => Promise<unknown>;
  /** Reloads the list after any decision. */
  reload: () => void;
}

/** Selection, the open dialog and the bulk runners shared by every approvals screen. */
export const useApprovalActions = <T,>({ rows, idOf, labelOf, approve, reject, reassign, reload }: Options<T>) => {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [dialog, setDialog] = useState<ApprovalDialog | null>(null);

  const ids = rows.map(idOf);
  const subjects = useCallback(
    (list: string[]): ApprovalSubject[] =>
      list.map((id) => ({ id, label: labelOf(rows.find((row) => idOf(row) === id) as T) })),
    [rows, idOf, labelOf],
  );

  const toggle = (id: string) => setSelected((current) => toggleId(current, id));
  const selectAll = () => setSelected(new Set(ids));
  const clear = () => setSelected(new Set());
  const selectedIds = ids.filter((id) => selected.has(id));

  const finish = (result: { succeeded: string[]; failed: { id: string; message: string }[] }, doneWord: string) => {
    const message = bulkSummary(result, doneWord);
    if (result.failed.length === 0) toastService.success(message);
    else toastService.error(`${message}: ${result.failed[0].message}`);
    setSelected(new Set(result.failed.map((failure) => failure.id)));
    setDialog(null);
    reload();
  };

  const confirmDecision = async (comment: string) => {
    if (dialog?.kind !== "decide") return;
    const { approve: approving, ids: target } = dialog;
    const result = await runBulk(target, (id) => (approving ? approve(id, comment) : reject(id, comment)));
    finish(result, approving ? "approved" : "rejected");
  };

  const confirmReassign = async (approverId: string) => {
    if (dialog?.kind !== "reassign") return;
    const result = await runBulk(dialog.ids, (id) => reassign(id, approverId));
    finish(result, "re-assigned");
  };

  return {
    selected,
    selectedIds,
    isAll: allSelected(selected, ids),
    toggle,
    selectAll,
    clear,
    dialog,
    setDialog,
    subjects,
    confirmDecision,
    confirmReassign,
  };
};
