import React, { useCallback, useEffect, useState } from "react";
import { Check, ChefHat, Eye, UserRoundCog, X } from "lucide-react";
import { EmptyState, Loader } from "@vosox/shared-ui";
import { approveRecipe, getRecipeApprovals, rejectRecipe, type SilaRecipeListItem } from "../../../api/silaMe/silaRecipeApi";
import { reassignApproval } from "../../../api/silaMe/silaMaterialsApi";
import SilaApprovalBulkBar from "../approvals/SilaApprovalBulkBar";
import SilaApprovalDialogs from "../approvals/SilaApprovalDialogs";
import { useApprovalActions } from "../approvals/useApprovalActions";
import { formatDateTime } from "../../cart/lineFormat";
import SilaRecipeDetailView from "./SilaRecipeDetailView";
import SilaRecipeWorkflowSummary from "./SilaRecipeWorkflowSummary";
import { approvalEvent, formatCost, recipeBadgeClass, recipeLabel } from "./recipeFormat";
import "../silaMeTheme.css";
import "../inventory/SilaInventoryCommandCenter.css";
import "./SilaRecipes.css";

const idOf = (row: SilaRecipeListItem) => row.id;
const labelOf = (row: SilaRecipeListItem) => `${row.recipeCode} · ${row.name}`;

/** Recipes waiting for the signed-in user's decision: approve, reject or re-assign them one by one or in bulk, or open one to review it. */
const SilaRecipeApprovals: React.FC = () => {
  const [rows, setRows] = useState<SilaRecipeListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await getRecipeApprovals());
    } catch (err: unknown) {
      setRows([]);
      setError(err instanceof Error ? err.message : "Could not load the recipes waiting for you.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const actions = useApprovalActions<SilaRecipeListItem>({
    rows,
    idOf,
    labelOf,
    approve: approveRecipe,
    reject: rejectRecipe,
    reassign: (id, approverId) => reassignApproval("RECIPE", id, approverId),
    reload: load,
  });

  const decide = (ids: string[], approve: boolean) => actions.setDialog({ kind: "decide", approve, ids });
  const reassign = (ids: string[]) => actions.setDialog({ kind: "reassign", ids });

  if (openId) {
    return (
      <SilaRecipeDetailView
        recipeId={openId}
        canManage={false}
        onBack={() => setOpenId(null)}
        onEdit={() => undefined}
        onChanged={load}
      />
    );
  }

  return (
    <div className="sila-me srec-page lic-page lic-appr" data-testid="recipe-approvals">
      <header className="lic-header">
        <div className="lic-brand">
          <span className="lic-logo" aria-hidden>S</span>
          <div>
            <p className="lic-eyebrow">Approvals</p>
            <h1>Recipe Approvals</h1>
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
          <Loader size={24} message="Loading approvals..." />
        ) : error ? (
          <EmptyState
            variant="error"
            title="Couldn't load approvals"
            description={error}
            action={<button type="button" className="lic-btn lic-btn--ghost" onClick={load}>Try again</button>}
          />
        ) : rows.length === 0 ? (
          <EmptyState title="Nothing is waiting for you" />
        ) : (
          <div className="lic-ledger">
            <table>
              <thead>
                <tr>
                  <th scope="col" className="lic-appr-col-check"><span className="sila-visually-hidden">Select</span></th>
                  <th scope="col">Recipe</th>
                  <th scope="col">Event</th>
                  <th scope="col">Level / approver</th>
                  <th scope="col">Category</th>
                  <th scope="col" className="is-num">Menu price</th>
                  <th scope="col" className="is-num">Recipe cost</th>
                  <th scope="col">Status</th>
                  <th scope="col">Submitted</th>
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
                        aria-label={`Select ${row.recipeCode}`}
                      />
                    </td>
                    <td>
                      <span className="lic-ledger__item">
                        <span className="lic-class-ico"><ChefHat size={15} aria-hidden /></span>
                        <span>
                          <strong>{row.name}</strong>
                          <small className="lic-mono">{row.recipeCode}{row.posCode ? ` · POS ${row.posCode}` : ""}</small>
                        </span>
                      </span>
                    </td>
                    <td>
                      <span className="lic-pill lic-pill--blue">{row.approvalEvent || approvalEvent(row.activeVersion)}</span>
                      <small className="lic-appr-sub">v{row.version}</small>
                    </td>
                    <td>
                      {row.approvalLevel != null ? `Level ${row.approvalLevel}${row.approvalLevelCount ? ` of ${row.approvalLevelCount}` : ""}` : "—"}
                      {(row.approverName || row.approverRole) && (
                        <small className="lic-appr-sub">{[row.approverName, row.approverRole].filter(Boolean).join(" · ")}</small>
                      )}
                    </td>
                    <td>{row.category || "—"}</td>
                    <td className="is-num lic-mono">
                      {row.menuPrice == null ? <span className="lic-pill lic-pill--amber">No menu price</span> : formatCost(row.menuPrice, row.currency)}
                    </td>
                    <td className="is-num lic-mono">{formatCost(row.totalCost, row.currency)}</td>
                    <td><span className={recipeBadgeClass(row.status)}>{recipeLabel(row.status)}</span></td>
                    <td>{formatDateTime(row.submittedOn ?? row.dateUpdated)}</td>
                    <td className="is-num lic-appr-col-actions">
                      <span className="lic-mm-actions">
                        <button type="button" className="lic-icon-btn" title="Review recipe" aria-label={`Review ${row.recipeCode}`} onClick={() => setOpenId(row.id)}>
                          <Eye size={15} aria-hidden />
                        </button>
                        <button type="button" className="lic-icon-btn lic-icon-btn--ok" title="Approve" aria-label={`Approve ${row.recipeCode}`} onClick={() => decide([row.id], true)}>
                          <Check size={15} aria-hidden />
                        </button>
                        <button type="button" className="lic-icon-btn lic-icon-btn--bad" title="Reject" aria-label={`Reject ${row.recipeCode}`} onClick={() => decide([row.id], false)}>
                          <X size={15} aria-hidden />
                        </button>
                        <button type="button" className="lic-icon-btn" title="Re-assign approver" aria-label={`Re-assign ${row.recipeCode}`} onClick={() => reassign([row.id])}>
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
      </section>
      <SilaRecipeWorkflowSummary />

      <SilaApprovalDialogs
        dialog={actions.dialog}
        noun="recipe"
        referenceType="RECIPE"
        subjects={actions.subjects}
        onClose={() => actions.setDialog(null)}
        onDecide={actions.confirmDecision}
        onReassign={actions.confirmReassign}
      />
    </div>
  );
};

export default SilaRecipeApprovals;
