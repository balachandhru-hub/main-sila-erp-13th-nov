/**
 * LOCAL recurring occurrence planning — deterministic schedule math.
 * Idempotency key format used when creating events:
 *   RCP|{planCode}|{yyyy-MM-dd}|{mealPeriod}
 */

export type RecurringFrequency = "DAILY" | "WEEKLY" | "SELECTED_WEEKDAYS";

export interface RecurringPlanDraft {
  planCode: string;
  planName: string;
  mealPeriod: string;
  eventType: string;
  serviceStyle: string;
  frequency: RecurringFrequency;
  /** 0=Sun … 6=Sat when frequency is SELECTED_WEEKDAYS or WEEKLY (single weekday). */
  weekdays: number[];
  startDate: string; // yyyy-MM-dd
  endDate: string | null;
  serviceStartTime: string;
  serviceEndTime: string;
  defaultGuests: number;
  productionBufferPercent: number;
  guestVarianceTolerancePercent: number;
  planningHorizonDays: number;
  kitchenLocationId?: string | null;
  propertyId?: string | null;
  venueName?: string | null;
  currency: string;
}

export interface RecurringOccurrenceKey {
  occurrenceDate: string;
  mealPeriod: string;
  idempotencyKey: string;
  eventName: string;
}

function parseDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function formatDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function addDays(d: Date, days: number): Date {
  const next = new Date(d.getTime());
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

export function buildOccurrenceIdempotencyKey(planCode: string, date: string, mealPeriod: string): string {
  return `RCP|${planCode}|${date}|${mealPeriod}`.toUpperCase();
}

/** Generate occurrence keys within planning horizon (idempotent identifiers only). */
export function generateRecurringOccurrences(
  plan: RecurringPlanDraft,
  options?: { today?: Date },
): RecurringOccurrenceKey[] {
  const today = options?.today ? new Date(options.today) : new Date();
  const todayUtc = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const start = parseDate(plan.startDate);
  const horizonEnd = addDays(new Date(todayUtc), Math.max(1, plan.planningHorizonDays));
  const planEnd = plan.endDate ? parseDate(plan.endDate) : horizonEnd;
  const last = planEnd.getTime() < horizonEnd.getTime() ? planEnd : horizonEnd;

  const keys: RecurringOccurrenceKey[] = [];
  let cursor = start.getTime() > todayUtc ? start : new Date(todayUtc);
  // Include today if schedule matches.
  while (cursor.getTime() <= last.getTime()) {
    const dow = cursor.getUTCDay();
    let include = false;
    if (plan.frequency === "DAILY") include = true;
    else if (plan.frequency === "WEEKLY" || plan.frequency === "SELECTED_WEEKDAYS") {
      include = plan.weekdays.includes(dow);
    }
    if (include && cursor.getTime() >= start.getTime()) {
      const date = formatDate(cursor);
      keys.push({
        occurrenceDate: date,
        mealPeriod: plan.mealPeriod,
        idempotencyKey: buildOccurrenceIdempotencyKey(plan.planCode, date, plan.mealPeriod),
        eventName: `${plan.planName} · ${date}`,
      });
    }
    cursor = addDays(cursor, 1);
  }
  return keys;
}
