/**
 * Deterministic NL event brief extraction — LOCAL ONLY.
 * Does not invent dates, venues, kitchens, material codes, or guest counts.
 */

export type CulinaryEventInfoType =
  | "VERIFIED DATA"
  | "CALCULATED DATA"
  | "PREDICTED DATA"
  | "AI RECOMMENDATION"
  | "REQUIRES VERIFICATION";

export interface CulinaryEventLocationCandidate {
  locationId: string;
  propertyId?: string | null;
  locationCode: string;
  locationName: string;
  locationType?: string | null;
  outletName?: string | null;
}

export interface InferredCulinaryEventBrief {
  eventName: string;
  eventType: string | null;
  cuisine: string | null;
  serviceStyle: string | null;
  expectedGuests: number | null;
  venueHint: string | null;
  propertyHint: string | null;
  mealPeriod: string | null;
  dietaryTags: string[];
  commercialModel: "REVENUE" | "INTERNAL" | "COMPLIMENTARY" | null;
  startDateHint: string | null;
  startTimeHint: string | null;
  endTimeHint: string | null;
  missingMandatory: Array<"eventDate" | "eventName" | "expectedGuests">;
  rawBrief: string;
  fieldSources: Record<string, CulinaryEventInfoType>;
}

const EVENT_TYPE_PATTERNS: Array<{ type: string; pattern: RegExp }> = [
  { type: "Staff Party", pattern: /\bstaff\s+part(y|ies)\b/i },
  { type: "Staff Lunch", pattern: /\bstaff\s+lunch\b/i },
  { type: "Staff Dinner", pattern: /\bstaff\s+dinner\b/i },
  { type: "Staff Breakfast", pattern: /\bstaff\s+breakfast\b/i },
  { type: "Wedding", pattern: /\bwedding\b/i },
  { type: "Conference", pattern: /\bconference\b/i },
  { type: "Gala Dinner", pattern: /\bgala\b/i },
  { type: "Corporate Event", pattern: /\bcorporate\b/i },
  { type: "VIP Event", pattern: /\bvip\b/i },
  { type: "Birthday", pattern: /\bbirthday\b/i },
  { type: "Private Dining", pattern: /\bprivate\s+dining\b/i },
  { type: "Sunday Brunch", pattern: /\bbrunch\b/i },
  { type: "Regular Buffet", pattern: /\bbuffet\b/i },
  { type: "Daily Breakfast", pattern: /\bdaily\s+breakfast\b/i },
  { type: "Daily Lunch", pattern: /\bdaily\s+lunch\b/i },
  { type: "Daily Dinner", pattern: /\bdaily\s+dinner\b/i },
];

const CUISINE_PATTERNS: Array<{ cuisine: string; pattern: RegExp }> = [
  { cuisine: "Continental", pattern: /\bcontinental\b/i },
  { cuisine: "Arabic", pattern: /\barabic\b/i },
  { cuisine: "North Indian", pattern: /\bnorth\s+indian\b/i },
  { cuisine: "South Indian", pattern: /\bsouth\s+indian\b/i },
  { cuisine: "Indian", pattern: /\bindian\b/i },
  { cuisine: "Asian", pattern: /\basian\b/i },
  { cuisine: "Mediterranean", pattern: /\bmediterranean\b/i },
  { cuisine: "Italian", pattern: /\bitalian\b/i },
  { cuisine: "International", pattern: /\binternational\b/i },
];

const SERVICE_PATTERNS: Array<{ style: string; pattern: RegExp }> = [
  { style: "BUFFET", pattern: /\bbuffet\b/i },
  { style: "PLATED", pattern: /\bplated\b|\bset\s+menu\b/i },
  { style: "LIVE_STATION", pattern: /\blive\s+(counter|station|bbq)\b/i },
  { style: "FAMILY_STYLE", pattern: /\bfamily\s+style\b/i },
  { style: "COCKTAIL_RECEPTION", pattern: /\bcocktail\b/i },
];

const MEAL_PATTERNS: Array<{ period: string; pattern: RegExp }> = [
  { period: "Breakfast", pattern: /\bbreakfast\b/i },
  { period: "Lunch", pattern: /\blunch\b/i },
  { period: "Dinner", pattern: /\bdinner\b|\bgala\b/i },
  { period: "Brunch", pattern: /\bbrunch\b/i },
];

const numberWords: Record<string, number> = {
  one: 1,
  two: 2,
  five: 5,
  ten: 10,
  twenty: 20,
  fifty: 50,
  hundred: 100,
  thousand: 1000,
};

function parseGuests(raw: string): number | null {
  const digit =
    raw.match(/\b(?:for|with)\s+(\d{1,5})\s+(?:guests?|people|pax|covers?)\b/i) ||
    raw.match(/\b(\d{1,5})\s+(?:guests?|people|pax|covers?)\b/i);
  if (digit) return Math.max(1, Number(digit[1]));

  for (const [word, value] of Object.entries(numberWords)) {
    if (new RegExp(`\\b${word}\\s+(?:guests?|people|pax|covers?)\\b`, "i").test(raw)) {
      return value;
    }
  }
  return null;
}

function parseDateHint(raw: string, now = new Date()): string | null {
  const iso = raw.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (iso) return iso[1];

  const dmy = raw.match(/\b(\d{1,2})[\/\-](\d{1,2})[\/\-](20\d{2})\b/);
  if (dmy) {
    const day = dmy[1].padStart(2, "0");
    const month = dmy[2].padStart(2, "0");
    return `${dmy[3]}-${month}-${day}`;
  }

  const weekdays = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  const lower = raw.toLowerCase();
  if (/\btoday\b/.test(lower)) return now.toISOString().slice(0, 10);
  if (/\btomorrow\b/.test(lower)) {
    const t = new Date(now.getTime() + 86400000);
    return t.toISOString().slice(0, 10);
  }

  const nextDay = lower.match(/\bnext\s+(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/);
  if (nextDay) {
    const target = weekdays.indexOf(nextDay[1]);
    const current = now.getDay();
    let delta = (target - current + 7) % 7;
    if (delta === 0) delta = 7;
    const t = new Date(now.getTime() + delta * 86400000);
    return t.toISOString().slice(0, 10);
  }

  return null;
}

function parseTimeHint(raw: string, which: "start" | "end"): string | null {
  const matches = [...raw.matchAll(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/gi)];
  if (matches.length === 0) return null;
  const pick = which === "end" && matches.length > 1 ? matches[1] : matches[0];
  let hour = Number(pick[1]);
  const minute = pick[2] ? Number(pick[2]) : 0;
  const meridiem = pick[3].toLowerCase();
  if (meridiem === "pm" && hour < 12) hour += 12;
  if (meridiem === "am" && hour === 12) hour = 0;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function extractVenueHint(raw: string): string | null {
  const inMatch = raw.match(/\bin\s+([A-Za-z][A-Za-z0-9\s&.-]{1,40}?)(?:,|\s+for\s+|\s+with\s+|$)/i);
  if (!inMatch) return null;
  const hint = inMatch[1].trim().replace(/\s+/g, " ");
  if (/^(the|a|an)$/i.test(hint)) return null;
  if (/^\d+\s+(guests?|people)/i.test(hint)) return null;
  return hint.slice(0, 60);
}

function buildEventName(parts: {
  eventType: string | null;
  venueHint: string | null;
  cuisine: string | null;
  raw: string;
}): string {
  if (parts.venueHint && parts.eventType) return `${parts.venueHint} ${parts.eventType}`.slice(0, 80);
  if (parts.eventType && parts.cuisine) return `${parts.cuisine} ${parts.eventType}`.slice(0, 80);
  if (parts.eventType) return parts.eventType;
  const cleaned = parts.raw
    .replace(/\bfor\s+\d+\s+(?:guests?|people|pax|covers?)\b/gi, "")
    .replace(/\bplanning\s+(for|a|an)?\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  return (cleaned || "Culinary Event").slice(0, 80);
}

/** LOCAL deterministic NL → structured event draft fields. */
export function inferCulinaryEventBriefFromPrompt(
  prompt: string,
  options?: { now?: Date },
): InferredCulinaryEventBrief {
  const raw = prompt.trim().replace(/\s+/g, " ");
  const fieldSources: Record<string, CulinaryEventInfoType> = {};

  let eventType: string | null = null;
  for (const row of EVENT_TYPE_PATTERNS) {
    if (row.pattern.test(raw)) {
      eventType = row.type;
      fieldSources.eventType = "CALCULATED DATA";
      break;
    }
  }

  let cuisine: string | null = null;
  for (const row of CUISINE_PATTERNS) {
    if (row.pattern.test(raw)) {
      cuisine = row.cuisine;
      fieldSources.cuisine = "CALCULATED DATA";
      break;
    }
  }

  let serviceStyle: string | null = null;
  for (const row of SERVICE_PATTERNS) {
    if (row.pattern.test(raw)) {
      serviceStyle = row.style;
      fieldSources.serviceStyle = "CALCULATED DATA";
      break;
    }
  }
  if (!serviceStyle && (eventType === "Staff Party" || cuisine)) {
    serviceStyle = "BUFFET";
    fieldSources.serviceStyle = "AI RECOMMENDATION";
  }

  let mealPeriod: string | null = null;
  for (const row of MEAL_PATTERNS) {
    if (row.pattern.test(raw)) {
      mealPeriod = row.period;
      fieldSources.mealPeriod = "CALCULATED DATA";
      break;
    }
  }

  const expectedGuests = parseGuests(raw);
  if (expectedGuests != null) fieldSources.expectedGuests = "CALCULATED DATA";

  const venueHint = extractVenueHint(raw);
  if (venueHint) {
    fieldSources.venueHint = "REQUIRES VERIFICATION";
    fieldSources.propertyHint = "REQUIRES VERIFICATION";
  }

  const dietaryTags: string[] = [];
  if (/\bhalal\b/i.test(raw)) dietaryTags.push("HALAL");
  if (/\bvegetarian\b/i.test(raw)) dietaryTags.push("VEGETARIAN");
  if (/\bvegan\b/i.test(raw)) dietaryTags.push("VEGAN");
  if (/gluten[-\s]?free/i.test(raw)) dietaryTags.push("GLUTEN_FREE");
  if (dietaryTags.length) fieldSources.dietaryTags = "CALCULATED DATA";

  let commercialModel: InferredCulinaryEventBrief["commercialModel"] = null;
  if (/staff|internal|employee/i.test(raw)) {
    commercialModel = "INTERNAL";
    fieldSources.commercialModel = "CALCULATED DATA";
  } else if (/complimentary|comp\b/i.test(raw)) {
    commercialModel = "COMPLIMENTARY";
    fieldSources.commercialModel = "CALCULATED DATA";
  }

  const startDateHint = parseDateHint(raw, options?.now);
  if (startDateHint) fieldSources.startDateHint = "CALCULATED DATA";

  const startTimeHint = parseTimeHint(raw, "start");
  const endTimeHint = parseTimeHint(raw, "end");
  if (startTimeHint) fieldSources.startTimeHint = "CALCULATED DATA";
  if (endTimeHint) fieldSources.endTimeHint = "CALCULATED DATA";

  const eventName = buildEventName({ eventType, venueHint, cuisine, raw });
  fieldSources.eventName = "CALCULATED DATA";

  const missingMandatory: InferredCulinaryEventBrief["missingMandatory"] = [];
  if (!eventName.trim()) missingMandatory.push("eventName");
  if (!startDateHint) missingMandatory.push("eventDate");
  if (expectedGuests == null) missingMandatory.push("expectedGuests");

  return {
    eventName,
    eventType,
    cuisine,
    serviceStyle,
    expectedGuests,
    venueHint,
    propertyHint: venueHint,
    mealPeriod,
    dietaryTags,
    commercialModel,
    startDateHint,
    startTimeHint,
    endTimeHint,
    missingMandatory,
    rawBrief: raw,
    fieldSources,
  };
}

/**
 * Resolve property/kitchen against authorized Location Master rows.
 * Never invents a location code — returns null when no authorized match.
 */
export function resolveEventLocationFromHint(
  hint: string | null | undefined,
  locations: CulinaryEventLocationCandidate[],
): CulinaryEventLocationCandidate | null {
  const q = (hint || "").trim().toLowerCase();
  if (!q || locations.length === 0) return null;

  const scored = locations
    .map((loc) => {
      const hay = [loc.locationName, loc.locationCode, loc.outletName, loc.propertyId]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      let score = 0;
      if (hay === q) score = 100;
      else if (hay.includes(q)) score = 80;
      else if (q.includes(loc.locationCode.toLowerCase())) score = 70;
      else {
        const tokens = q.split(/\s+/).filter((t) => t.length >= 2);
        const hits = tokens.filter((t) => hay.includes(t)).length;
        score = hits * 20;
      }
      return { loc, score };
    })
    .filter((row) => row.score >= 40)
    .sort((a, b) => b.score - a.score);

  return scored[0]?.loc ?? null;
}

export function pickDefaultKitchen(
  locations: CulinaryEventLocationCandidate[],
): CulinaryEventLocationCandidate | null {
  if (locations.length === 0) return null;
  const kitchen = locations.find((loc) => /kitchen|main|central/i.test(`${loc.locationType || ""} ${loc.locationName}`));
  return kitchen || locations[0];
}
