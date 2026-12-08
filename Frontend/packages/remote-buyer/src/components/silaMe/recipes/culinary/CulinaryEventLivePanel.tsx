import React, { useState } from "react";
import { Pause, Play, Square, Ban, Users, RefreshCw } from "lucide-react";
import {
  cancelCulinaryEvent,
  transitionCulinaryEventLive,
  updateCulinaryEvent,
  type SilaCulinaryEvent,
  type SilaCulinaryUpsertEventRequest,
} from "../../../../api/silaMe/silaCulinaryEventMenuApi";
import { toastService } from "@vosox/shared-ui";
import "./CulinaryEventLivePanel.css";

interface CulinaryEventLivePanelProps {
  event: SilaCulinaryEvent;
  form: SilaCulinaryUpsertEventRequest;
  onFormChange: (next: SilaCulinaryUpsertEventRequest) => void;
  onEventUpdated: (event: SilaCulinaryEvent) => void;
  onOpenReconcile: () => void;
}

const canStart = (status: string) =>
  ["READY_FOR_MRP", "APPROVED", "SCHEDULED", "READY_FOR_EXECUTION", "PAUSED"].includes(status);

const CulinaryEventLivePanel: React.FC<CulinaryEventLivePanelProps> = ({
  event,
  form,
  onFormChange,
  onEventUpdated,
  onOpenReconcile,
}) => {
  const [busy, setBusy] = useState(false);
  const [actualGuests, setActualGuests] = useState(event.expectedGuests || event.guaranteedGuests || 0);
  const [remarks, setRemarks] = useState("");

  const run = async (fn: () => Promise<SilaCulinaryEvent>, ok: string) => {
    setBusy(true);
    try {
      const updated = await fn();
      onEventUpdated(updated);
      toastService.success(ok);
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Live action failed.");
    } finally {
      setBusy(false);
    }
  };

  const saveGuestCount = async () => {
    setBusy(true);
    try {
      const updated = await updateCulinaryEvent(event.id, {
        ...form,
        expectedGuests: actualGuests,
        guaranteedGuests: form.guaranteedGuests || actualGuests,
        adultsCount: actualGuests,
        startDateUtc: new Date(form.startDateUtc).toISOString(),
        endDateUtc: new Date(form.endDateUtc || form.startDateUtc).toISOString(),
        changeReason: "Live guest count update",
      });
      onFormChange({
        ...form,
        expectedGuests: actualGuests,
        adultsCount: actualGuests,
      });
      onEventUpdated(updated);
      toastService.success("Guest count updated. Remaining demand should be recalculated locally.");
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Failed to update guests.");
    } finally {
      setBusy(false);
    }
  };

  const guestDelta = actualGuests - (event.guaranteedGuests || 0);

  return (
    <section className="ael-live" data-testid="event-live-panel">
      <div className="ael-live__head">
        <div>
          <h3 className="ael-live__title">Live Event</h3>
          <p className="ael-live__subtitle">
            Status-only kitchen operations. Inventory issues and waste use existing transactional services —
            this screen never dual-posts stock.
          </p>
        </div>
        <span className={`cs2-badge ${event.status === "IN_PROGRESS" ? "cs2-badge--live" : "cs2-badge--indigo"}`}>
          {event.status}
        </span>
      </div>

      <div className="ael-live__kpi">
        <div><span>Expected</span><strong>{event.expectedGuests.toLocaleString()}</strong></div>
        <div><span>Planning</span><strong>{event.planningGuests.toLocaleString()}</strong></div>
        <div><span>Menu lines</span><strong>{event.primaryMenu?.lines.length ?? 0}</strong></div>
        <div>
          <span>Food cost</span>
          <strong>
            {event.costVisible && event.totalEstimatedMenuCost != null
              ? `${event.currency} ${event.totalEstimatedMenuCost.toFixed(0)}`
              : "—"}
          </strong>
        </div>
        <div>
          <span>Guest variance</span>
          <strong className={guestDelta === 0 ? "" : guestDelta > 0 ? "is-up" : "is-down"}>
            {guestDelta > 0 ? "+" : ""}
            {guestDelta}
          </strong>
        </div>
      </div>

      <div className="ael-live__actions" role="toolbar" aria-label="Live event actions">
        <button
          type="button"
          className="sila-studio-btn sila-studio-btn--primary"
          disabled={busy || !canStart(event.status)}
          onClick={() =>
            void run(
              () => transitionCulinaryEventLive(event.id, "START", { reason: remarks || "Event started", actualGuests }),
              "Event started.",
            )
          }
        >
          <Play size={14} aria-hidden="true" /> Start Event
        </button>
        <button
          type="button"
          className="sila-studio-btn sila-studio-btn--secondary"
          disabled={busy || event.status !== "IN_PROGRESS"}
          onClick={() =>
            void run(
              () => transitionCulinaryEventLive(event.id, "PAUSE", { reason: remarks || "Paused" }),
              "Event paused.",
            )
          }
        >
          <Pause size={14} aria-hidden="true" /> Pause
        </button>
        <button
          type="button"
          className="sila-studio-btn sila-studio-btn--secondary"
          disabled={busy || event.status !== "PAUSED"}
          onClick={() =>
            void run(
              () => transitionCulinaryEventLive(event.id, "RESUME", { reason: remarks || "Resumed" }),
              "Event resumed.",
            )
          }
        >
          <RefreshCw size={14} aria-hidden="true" /> Resume
        </button>
        <button
          type="button"
          className="sila-studio-btn sila-studio-btn--primary"
          disabled={busy || !["IN_PROGRESS", "PAUSED"].includes(event.status)}
          onClick={() =>
            void run(async () => {
              const ended = await transitionCulinaryEventLive(event.id, "END", {
                reason: remarks || "Service ended",
                actualGuests,
              });
              onOpenReconcile();
              return ended;
            }, "Event ended — open Quick Closure.")
          }
        >
          <Square size={14} aria-hidden="true" /> End Event
        </button>
        <button
          type="button"
          className="sila-studio-btn sila-studio-btn--secondary"
          disabled={busy || ["CANCELLED", "CANCELLED_RECONCILIATION_PENDING", "OPERATIONALLY_CLOSED", "FINANCIALLY_CLOSED"].includes(event.status)}
          onClick={() =>
            void run(
              () => cancelCulinaryEvent(event.id, remarks || "Cancelled from Live Event"),
              "Event cancelled.",
            )
          }
        >
          <Ban size={14} aria-hidden="true" /> Cancel
        </button>
      </div>

      <div className="ael-live__guest">
        <label>
          <Users size={14} aria-hidden="true" /> Actual / live guests
          <div className="ael-live__guest-row">
            <input
              type="range"
              min={0}
              max={Math.max(2000, actualGuests * 2 || 2000)}
              step={10}
              value={actualGuests}
              disabled={busy}
              onChange={(e) => setActualGuests(Number(e.target.value) || 0)}
            />
            <input
              type="number"
              min={0}
              value={actualGuests || ""}
              disabled={busy}
              onChange={(e) => setActualGuests(Number(e.target.value) || 0)}
            />
            <button type="button" className="sila-studio-btn sila-studio-btn--primary" disabled={busy} onClick={() => void saveGuestCount()}>
              Update Guest Count
            </button>
          </div>
        </label>
        <p className="ael-live__hint">
          Changing guests updates remaining demand only — completed production is not re-scaled. Changes beyond
          configured tolerance should go through revised approval.
        </p>
      </div>

      <label className="ael-live__remarks">
        Operational remarks
        <textarea
          value={remarks}
          disabled={busy}
          rows={2}
          placeholder="Opening remarks, pause reason, closing notes…"
          onChange={(e) => setRemarks(e.target.value)}
        />
      </label>
    </section>
  );
};

export default CulinaryEventLivePanel;
