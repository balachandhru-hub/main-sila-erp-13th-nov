/** Shared Event Studio menu / ingredients helpers — LOCAL deterministic defaults. */

export const EVENT_MENU_COURSES = [
  "Welcome Drinks",
  "Starters",
  "Salads",
  "Soups",
  "Main Courses",
  "Side Dishes",
  "Live Stations",
  "Desserts",
  "Beverages",
  "Other",
] as const;

export type EventMenuCourse = (typeof EVENT_MENU_COURSES)[number];

export type EventMenuDensity = "grid" | "compact" | "list";

/** Prefer AED for Event Studio displays when API returns blank or INR. */
export function eventDisplayCurrency(raw?: string | null): string {
  const c = (raw || "").trim().toUpperCase();
  if (!c || c === "INR" || c === "RS" || c === "₹") return "AED";
  return c;
}

export function formatEventMoney(amount: number | null | undefined, currency?: string | null): string {
  if (amount == null || Number.isNaN(Number(amount))) return "—";
  return `${eventDisplayCurrency(currency)} ${Number(amount).toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

/** Sensible portion UOM — beverages use ML; plated courses use PORTION (not G). */
export function defaultPortionUom(courseName: string, isBeverage?: boolean, category?: string): string {
  const course = (courseName || "").toLowerCase();
  const cat = (category || "").toLowerCase();
  if (
    isBeverage ||
    /drink|beverage|welcome/.test(course) ||
    /drink|beverage/.test(cat)
  ) {
    return "ML";
  }
  if (/live/.test(course)) return "PORTION";
  return "PORTION";
}

export function defaultPortionSize(courseName: string, isBeverage?: boolean): number {
  const uom = defaultPortionUom(courseName, isBeverage);
  if (uom === "ML") return 150;
  return 1;
}

export function normalizeCourseName(raw?: string | null): string {
  const value = (raw || "").trim();
  if (!value) return "Other";
  const lower = value.toLowerCase();
  const hit = EVENT_MENU_COURSES.find((c) => c.toLowerCase() === lower);
  if (hit) return hit;
  if (/welcome|mocktail|cocktail|welcome drink/.test(lower)) return "Welcome Drinks";
  if (/starter|appetizer|canap/.test(lower)) return "Starters";
  if (/salad/.test(lower)) return "Salads";
  if (/soup/.test(lower)) return "Soups";
  if (/main|entree|entrée/.test(lower)) return "Main Courses";
  if (/side/.test(lower)) return "Side Dishes";
  if (/live|station|bbq|carving/.test(lower)) return "Live Stations";
  if (/dessert|sweet|pastry/.test(lower)) return "Desserts";
  if (/beverage|drink|juice|coffee|tea/.test(lower)) return "Beverages";
  return value;
}

export type ConsolidatedMaterialLine = {
  key: string;
  ingredientName: string;
  materialCode: string | null;
  materialDescription: string | null;
  requiredQty: number;
  onHandQty: number | null;
  shortageQty: number;
  uom: string;
  stockIndicator: string;
  dishes: string[];
  /** Suggested sister location when kitchen stock is short — local heuristic label. */
  recommendedTransferFrom: string | null;
  transferQty: number;
};

type MaterialLike = {
  dishName: string;
  ingredientName: string;
  materialCode?: string | null;
  materialDescription?: string | null;
  requiredQty: number;
  recipeUom: string;
  onHandStock?: number | null;
  stockIndicator: string;
  baseUom?: string | null;
};

/** Roll up material preview into PR / transfer consolidation rows. */
export function consolidateEventMaterials(
  lines: MaterialLike[],
  options?: { kitchenLabel?: string | null; sisterLocationLabel?: string | null },
): ConsolidatedMaterialLine[] {
  const sister = options?.sisterLocationLabel?.trim() || "Central Store / sister kitchen";
  const map = new Map<string, ConsolidatedMaterialLine>();

  for (const line of lines) {
    const code = line.materialCode?.trim() || "";
    const key = code
      ? `M:${code}`
      : `I:${(line.ingredientName || "").trim().toLowerCase()}|${line.recipeUom}`;
    const required = Number(line.requiredQty) || 0;
    const onHand = line.onHandStock != null ? Number(line.onHandStock) : null;
    const existing = map.get(key);
    if (!existing) {
      const shortage = onHand == null ? required : Math.max(0, required - onHand);
      map.set(key, {
        key,
        ingredientName: line.ingredientName,
        materialCode: code || null,
        materialDescription: line.materialDescription ?? null,
        requiredQty: required,
        onHandQty: onHand,
        shortageQty: shortage,
        uom: line.recipeUom || line.baseUom || "EA",
        stockIndicator: line.stockIndicator,
        dishes: [line.dishName],
        recommendedTransferFrom: shortage > 0 ? sister : null,
        transferQty: shortage,
      });
      continue;
    }
    existing.requiredQty += required;
    if (onHand != null) {
      existing.onHandQty = (existing.onHandQty ?? 0) + onHand;
    }
    if (!existing.dishes.includes(line.dishName)) existing.dishes.push(line.dishName);
    const oh = existing.onHandQty;
    existing.shortageQty = oh == null ? existing.requiredQty : Math.max(0, existing.requiredQty - oh);
    existing.transferQty = existing.shortageQty;
    existing.recommendedTransferFrom = existing.shortageQty > 0 ? sister : null;
    if (line.stockIndicator !== "SUFFICIENT") existing.stockIndicator = line.stockIndicator;
  }

  return [...map.values()].sort((a, b) => b.shortageQty - a.shortageQty || a.ingredientName.localeCompare(b.ingredientName));
}

export const ACTIVE_EVENT_STORAGE_KEY = "sila.eventStudio.activeEventId";
export const ACTIVE_EVENT_CODE_STORAGE_KEY = "sila.eventStudio.activeEventCode";

export function rememberActiveEvent(eventId: string, eventCode?: string | null): void {
  try {
    sessionStorage.setItem(ACTIVE_EVENT_STORAGE_KEY, eventId);
    if (eventCode) sessionStorage.setItem(ACTIVE_EVENT_CODE_STORAGE_KEY, eventCode);
  } catch {
    /* ignore */
  }
}

export function readActiveEventId(): string | null {
  try {
    return sessionStorage.getItem(ACTIVE_EVENT_STORAGE_KEY);
  } catch {
    return null;
  }
}
