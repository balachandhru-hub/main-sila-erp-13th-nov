import React, { useEffect, useMemo, useRef, useState } from "react";
import { History, Trash2, X } from "lucide-react";
import type { CulinaryRecipeDraftSummary } from "../../../../api/silaMe/silaCulinaryRecipesApi";
import { displayDraftStatus } from "../creationStudio/recipeCreationLabels";
import "./RecentRecipeDraftsAside.css";

interface RecentRecipeDraftsAsideProps {
  drafts: CulinaryRecipeDraftSummary[];
  activeDraftId?: string | null;
  deletingId?: string | null;
  limit?: number;
  /** panel = side column (landing); icon = header icon + popover (studio). */
  variant?: "panel" | "icon";
  /** Only used for panel variant. Default true. */
  defaultMinimized?: boolean;
  onOpenDraft: (draftId: string) => void;
  onDeleteDraft: (draftId: string) => void;
}

const RecentRecipeDraftsAside: React.FC<RecentRecipeDraftsAsideProps> = ({
  drafts,
  activeDraftId,
  deletingId,
  limit = 12,
  variant = "panel",
  defaultMinimized = true,
  onOpenDraft,
  onDeleteDraft,
}) => {
  const [open, setOpen] = useState(variant === "panel" ? !defaultMinimized : false);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const rootRef = useRef<HTMLElement | null>(null);

  const recent = useMemo(
    () =>
      drafts
        .filter((d) => !/CANCELLED|DELETED/i.test(d.status))
        .slice(0, limit),
    [drafts, limit],
  );

  useEffect(() => {
    if (variant !== "icon" || !open) return;
    const onDoc = (event: MouseEvent) => {
      const node = rootRef.current;
      if (!node) return;
      if (event.target instanceof Node && !node.contains(event.target)) {
        setOpen(false);
        setConfirmId(null);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        setConfirmId(null);
      }
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, variant]);

  const list = (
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
                onClick={() => {
                  onOpenDraft(draft.id);
                  if (variant === "icon") setOpen(false);
                }}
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
  );

  if (variant === "icon") {
    return (
      <aside
        ref={rootRef as React.RefObject<HTMLElement>}
        className={`rrd-icon${open ? " is-open" : ""}`}
        aria-label="Recent recipe drafts"
        data-testid="recent-recipe-drafts-aside"
        data-variant="icon"
      >
        <button
          type="button"
          className={`rcs-icon-btn${open ? " is-active" : ""}`}
          aria-expanded={open}
          aria-label="Recent recipe drafts"
          title="Recent drafts"
          onClick={() => setOpen((v) => !v)}
        >
          <History size={16} />
          {recent.length > 0 ? <span className="rrd-icon__badge">{recent.length}</span> : null}
        </button>
        {open ? (
          <div className="rrd-icon__popover" role="dialog" aria-label="Recent recipe drafts">
            <div className="rrd-icon__popover-head">
              <div>
                <strong>Recent drafts</strong>
                <span>{recent.length} available</span>
              </div>
              <button
                type="button"
                className="rcs-icon-btn rcs-icon-btn--quiet"
                aria-label="Close recent drafts"
                onClick={() => setOpen(false)}
              >
                <X size={14} />
              </button>
            </div>
            {list}
          </div>
        ) : null}
      </aside>
    );
  }

  return (
    <aside
      className={`rrd-aside${open ? "" : " is-minimized"}`}
      aria-label="Recent recipe drafts"
      data-testid="recent-recipe-drafts-aside"
      data-minimized={open ? "false" : "true"}
      data-variant="panel"
    >
      <div className="rrd-aside__head">
        <button
          type="button"
          className="rrd-aside__toggle"
          aria-expanded={open}
          title={open ? "Minimize recent drafts" : "Expand recent drafts"}
          onClick={() => setOpen((v) => !v)}
        >
          <History size={15} />
          <h2>Recent drafts</h2>
          <span className="rrd-aside__count">{recent.length}</span>
        </button>
      </div>
      {open ? list : null}
    </aside>
  );
};

export default RecentRecipeDraftsAside;
