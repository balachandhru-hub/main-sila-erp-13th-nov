import React, { useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Trash2 } from "lucide-react";
import type { CulinaryRecipeDraftSummary } from "../../../../api/silaMe/silaCulinaryRecipesApi";
import { displayDraftStatus } from "../creationStudio/recipeCreationLabels";
import "./RecentRecipeDraftsAside.css";

interface RecentRecipeDraftsAsideProps {
  drafts: CulinaryRecipeDraftSummary[];
  activeDraftId?: string | null;
  deletingId?: string | null;
  limit?: number;
  /** Default true — panel starts collapsed. */
  defaultMinimized?: boolean;
  onOpenDraft: (draftId: string) => void;
  onDeleteDraft: (draftId: string) => void;
}

const RecentRecipeDraftsAside: React.FC<RecentRecipeDraftsAsideProps> = ({
  drafts,
  activeDraftId,
  deletingId,
  limit = 12,
  defaultMinimized = true,
  onOpenDraft,
  onDeleteDraft,
}) => {
  const [minimized, setMinimized] = useState(defaultMinimized);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const recent = useMemo(
    () =>
      drafts
        .filter((d) => !/CANCELLED|DELETED/i.test(d.status))
        .slice(0, limit),
    [drafts, limit],
  );

  return (
    <aside
      className={`rrd-aside${minimized ? " is-minimized" : ""}`}
      aria-label="Recent recipe drafts"
      data-testid="recent-recipe-drafts-aside"
      data-minimized={minimized ? "true" : "false"}
    >
      <div className="rrd-aside__head">
        <button
          type="button"
          className="rrd-aside__toggle"
          aria-expanded={!minimized}
          title={minimized ? "Expand recent drafts" : "Minimize recent drafts"}
          onClick={() => setMinimized((v) => !v)}
        >
          <h2>Recent recipe drafts</h2>
          <span className="rrd-aside__count">{recent.length}</span>
          {minimized ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
        </button>
      </div>

      {!minimized ? (
        recent.length === 0 ? (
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
                      <button
                        type="button"
                        className="rrd-aside__ghost"
                        disabled={busy}
                        onClick={() => setConfirmId(null)}
                      >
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
        )
      ) : null}
    </aside>
  );
};

export default RecentRecipeDraftsAside;
