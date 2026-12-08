import React, { useMemo, useState } from "react";
import { toastService } from "@vosox/shared-ui";
import {
  createCulinaryEvent,
  listCulinaryEvents,
  type SilaCulinaryUpsertEventRequest,
} from "../../../../api/silaMe/silaCulinaryEventMenuApi";
import {
  generateRecurringOccurrences,
  type RecurringFrequency,
  type RecurringPlanDraft,
} from "./culinaryRecurringOccurrence";
import "./CulinaryRecurringPlansPanel.css";

interface CulinaryRecurringPlansPanelProps {
  defaultForm: SilaCulinaryUpsertEventRequest;
  onOpenEvent: (eventId: string) => void;
}

const WEEKDAY_OPTIONS = [
  { id: 1, label: "Mon" },
  { id: 2, label: "Tue" },
  { id: 3, label: "Wed" },
  { id: 4, label: "Thu" },
  { id: 5, label: "Fri" },
  { id: 6, label: "Sat" },
  { id: 0, label: "Sun" },
];

const CulinaryRecurringPlansPanel: React.FC<CulinaryRecurringPlansPanelProps> = ({
  defaultForm,
  onOpenEvent,
}) => {
  const [plan, setPlan] = useState<RecurringPlanDraft>({
    planCode: "STAFF-LUNCH",
    planName: "Daily Staff Lunch",
    mealPeriod: "Lunch",
    eventType: "Staff Lunch",
    serviceStyle: "BUFFET",
    frequency: "SELECTED_WEEKDAYS",
    weekdays: [1, 2, 3, 4, 5],
    startDate: new Date().toISOString().slice(0, 10),
    endDate: null,
    serviceStartTime: "12:00",
    serviceEndTime: "14:00",
    defaultGuests: 800,
    productionBufferPercent: 5,
    guestVarianceTolerancePercent: 10,
    planningHorizonDays: 7,
    kitchenLocationId: defaultForm.kitchenLocationId,
    propertyId: defaultForm.propertyId,
    venueName: defaultForm.venueName,
    currency: defaultForm.currency || "AED",
  });
  const [busy, setBusy] = useState(false);
  const [lastGenerated, setLastGenerated] = useState<string[]>([]);

  const preview = useMemo(() => generateRecurringOccurrences(plan), [plan]);

  const toggleWeekday = (day: number) => {
    setPlan((prev) => ({
      ...prev,
      weekdays: prev.weekdays.includes(day)
        ? prev.weekdays.filter((d) => d !== day)
        : [...prev.weekdays, day].sort(),
    }));
  };

  const generate = async () => {
    setBusy(true);
    try {
      const existing = await listCulinaryEvents({});
      const existingKeys = new Set(
        existing
          .map((ev) => (ev.bookingReference || ev.externalEventReference || "").toUpperCase())
          .filter(Boolean),
      );
      const createdIds: string[] = [];
      let skipped = 0;
      for (const occ of preview) {
        if (existingKeys.has(occ.idempotencyKey)) {
          skipped += 1;
          continue;
        }
        const created = await createCulinaryEvent({
          ...defaultForm,
          name: occ.eventName,
          eventType: plan.eventType,
          description: `Recurring plan ${plan.planCode} · ${plan.mealPeriod} · auto-generated`,
          bookingReference: occ.idempotencyKey,
          externalEventReference: occ.idempotencyKey,
          venueName: plan.venueName || defaultForm.venueName,
          propertyId: plan.propertyId || defaultForm.propertyId,
          kitchenLocationId: plan.kitchenLocationId || defaultForm.kitchenLocationId,
          outletLocationId: plan.kitchenLocationId || defaultForm.outletLocationId,
          startDateUtc: new Date(occ.occurrenceDate).toISOString(),
          endDateUtc: new Date(occ.occurrenceDate).toISOString(),
          startTime: plan.serviceStartTime,
          endTime: plan.serviceEndTime,
          guaranteedGuests: plan.defaultGuests,
          expectedGuests: plan.defaultGuests,
          adultsCount: plan.defaultGuests,
          childrenCount: 0,
          vipCount: 0,
          staffMealsCount: Math.max(1, Math.round(plan.defaultGuests * 0.02)),
          additionalAllowancePercent: plan.productionBufferPercent,
          netPricePerGuest: 0,
          serviceStyle: plan.serviceStyle,
          currency: plan.currency,
          wizardStepCompleted: 1,
        });
        existingKeys.add(occ.idempotencyKey);
        createdIds.push(created.id);
      }
      setLastGenerated(createdIds);
      toastService.success(
        `Generated ${createdIds.length} occurrence(s), skipped ${skipped} existing (idempotent).`,
      );
      if (createdIds[0]) onOpenEvent(createdIds[0]);
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Occurrence generation failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="arp-recurring" data-testid="recurring-plans-panel">
      <div className="arp-recurring__head">
        <div>
          <h3 className="arp-recurring__title">Recurring Culinary Plans</h3>
          <p className="arp-recurring__subtitle">
            Configure once. Local scheduler math generates individual event occurrences with stable
            idempotency keys — retries never duplicate demand.
          </p>
        </div>
        <button type="button" className="sila-studio-btn sila-studio-btn--primary" disabled={busy || preview.length === 0} onClick={() => void generate()}>
          Generate next {plan.planningHorizonDays} days
        </button>
      </div>

      <div className="arp-recurring__grid">
        <label>
          Plan code
          <input value={plan.planCode} disabled={busy} onChange={(e) => setPlan({ ...plan, planCode: e.target.value.toUpperCase().replace(/\s+/g, "-") })} />
        </label>
        <label>
          Plan name
          <input value={plan.planName} disabled={busy} onChange={(e) => setPlan({ ...plan, planName: e.target.value })} />
        </label>
        <label>
          Event type
          <input value={plan.eventType} disabled={busy} onChange={(e) => setPlan({ ...plan, eventType: e.target.value })} />
        </label>
        <label>
          Meal period
          <input value={plan.mealPeriod} disabled={busy} onChange={(e) => setPlan({ ...plan, mealPeriod: e.target.value })} />
        </label>
        <label>
          Frequency
          <select
            value={plan.frequency}
            disabled={busy}
            onChange={(e) => setPlan({ ...plan, frequency: e.target.value as RecurringFrequency })}
          >
            <option value="DAILY">Daily</option>
            <option value="SELECTED_WEEKDAYS">Selected weekdays</option>
            <option value="WEEKLY">Weekly (same weekdays)</option>
          </select>
        </label>
        <label>
          Horizon (days)
          <input
            type="number"
            min={1}
            max={60}
            value={plan.planningHorizonDays}
            disabled={busy}
            onChange={(e) => setPlan({ ...plan, planningHorizonDays: Number(e.target.value) || 7 })}
          />
        </label>
        <label>
          Default guests
          <input
            type="number"
            min={1}
            value={plan.defaultGuests}
            disabled={busy}
            onChange={(e) => setPlan({ ...plan, defaultGuests: Number(e.target.value) || 1 })}
          />
        </label>
        <label>
          Production buffer %
          <input
            type="number"
            min={0}
            value={plan.productionBufferPercent}
            disabled={busy}
            onChange={(e) => setPlan({ ...plan, productionBufferPercent: Number(e.target.value) || 0 })}
          />
        </label>
        <label>
          Start date
          <input type="date" value={plan.startDate} disabled={busy} onChange={(e) => setPlan({ ...plan, startDate: e.target.value })} />
        </label>
        <label>
          Service window
          <div className="arp-recurring__times">
            <input type="time" value={plan.serviceStartTime} disabled={busy} onChange={(e) => setPlan({ ...plan, serviceStartTime: e.target.value })} />
            <input type="time" value={plan.serviceEndTime} disabled={busy} onChange={(e) => setPlan({ ...plan, serviceEndTime: e.target.value })} />
          </div>
        </label>
      </div>

      <div className="arp-recurring__weekdays">
        {WEEKDAY_OPTIONS.map((d) => (
          <button
            key={d.id}
            type="button"
            className={`arp-recurring__day${plan.weekdays.includes(d.id) ? " is-on" : ""}`}
            disabled={busy || plan.frequency === "DAILY"}
            onClick={() => toggleWeekday(d.id)}
          >
            {d.label}
          </button>
        ))}
      </div>

      <div className="arp-recurring__preview">
        <strong>Preview · {preview.length} occurrence(s)</strong>
        <ul>
          {preview.slice(0, 14).map((occ) => (
            <li key={occ.idempotencyKey}>
              <code>{occ.idempotencyKey}</code> · {occ.eventName}
            </li>
          ))}
        </ul>
        {lastGenerated.length > 0 ? (
          <div className="arp-recurring__meta">Last run created {lastGenerated.length} new event(s).</div>
        ) : null}
      </div>
    </section>
  );
};

export default CulinaryRecurringPlansPanel;
