import React, { useMemo, useState } from "react";
import { Trash2 } from "lucide-react";
import type { CulinaryRecipeDraftSummary } from "../../../../api/silaMe/silaCulinaryRecipesApi";
import { displayDraftStatus } from "../creationStudio/recipeCreationLabels";
import "./RecentRecipeDraftsAside.css";

interface RecentRecipeDraftsAsideProps {
  drafts: CulinaryRecipeDraftSummary[];
  activeDraftId?: string | null;
  deletingId?: string | null;
  limit?: number;
  onOpenDraft: (draftId: string) => void;
  onDeleteDraft: (draftId: string) => void;
}

const RecentRecipeDraftsAside: React.FC<RecentRecipeDraftsAsideProps> = ({
  drafts,
  activeDraftId,
  deletingId,
  limit = 12,
  onOpenDraft,
  onDeleteDraft,
}) => {
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const recent = useMemo(
    () =>
      drafts
        .filter((d) => !/CANCELLED|DELETED/i.test(d.status))
        .slice(0, limit),
    [drafts, limit],
  );

  return (
    <aside className="rrd-aside" aria-label="Recent recipe drafts" data-testid="recent-recipe-drafts-aside">
      <div className="rrd-aside__head">
        <h2>Recent recipe drafts</h2>
        <span>{recent.length}</span>
      </div>
      {recent.length === 0 ? (
        <p className="rrd-aside__empty">No recent drafts yet. Generate or create a recipe to see it here.</p>
      ) : (
        <ul className="rrd-aside__list">
          {recent.map((draft) => {
            const isActive = activeDraftId === draft.id;
            const confirming = confirmId === draft.id;
            const busy = deletingId === draft.id;
            return (
              <li key={draft.id} className={isActive ? "is-active" : undefined}>
                <button
                  type="button"
                  className="rrd-aside__open"
                  onClick={() => onOpenDraft(draft.id)}
                  disabled={busy}
                >
                  <strong>{draft.recipeName || draft.draftReference}</strong>
                  <span>
                    {displayDraftStatus(draft.status)} · Rev {draft.revisionNumber}
                    {draft.kitchenName ? ` · ${draft.kitchenName}` : ""}
                  </span>
                  <span className="rrd-aside__meta">{draft.draftReference}</span>
                </button>
                {confirming ? (
                  <div className="rrd-aside__confirm">
                    <span>Delete this draft?</span>
                    <button
                      type="button"
                      className="rrd-aside__danger"
                      disabled={busy}
                      onClick={() => onDeleteDraft(draft.id)}
                    >
                      {busy ? "Deleting…" : "Delete"}
                    </button>
                    <button type="button" className="rrd-aside__ghost" disabled={busy} onClick={() => setConfirmId(null)}>
                      Keep
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="rrd-aside__delete"
                    title="Delete draft"
                    aria-label={`Delete ${draft.recipeName || draft.draftReference}`}
                    disabled={busy}
                    onClick={() => setConfirmId(draft.id)}
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
};

export default RecentRecipeDraftsAside;
