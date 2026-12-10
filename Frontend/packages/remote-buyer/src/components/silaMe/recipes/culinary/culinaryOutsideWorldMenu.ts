import type {
  SilaCulinaryAiMenuGenerateResult,
  SilaCulinaryMenuLine,
} from "../../../../api/silaMe/silaCulinaryEventMenuApi";

/** Authentic outside-world banquet dishes (SILA Culinary Intelligence research bank). */
const ARABIC_BANK: Record<string, string[]> = {
  "Welcome Drinks": ["Mint Limonana", "Jallab with Pine Nuts", "Saffron Rose Sherbet"],
  Starters: ["Hummus Bil Lahmeh", "Mutabbal", "Kibbeh Nayyeh", "Fattoush"],
  "Main Courses": ["Lamb Ouzi", "Chicken Machboos", "Samak Mashwi", "Shish Barak"],
  Desserts: ["Umm Ali", "Knefeh Nabulseya", "Date Maamoul"],
  Beverages: ["Arabic Cardamom Coffee", "Moroccan Mint Tea"],
};

function isPlaceholderDish(line: Pick<SilaCulinaryMenuLine, "dishName" | "notes">): boolean {
  const name = (line.dishName || "").trim();
  const notes = (line.notes || "").toLowerCase();
  if (/^chef\s+/i.test(name)) return true;
  if (/no published recipe found/i.test(notes)) return true;
  if (/matched published recipe master/i.test(notes)) return true;
  if (/phase 1a recipe/i.test(notes)) return true;
  return false;
}

export function needsOutsideWorldRepair(result: SilaCulinaryAiMenuGenerateResult | null | undefined): boolean {
  const lines = result?.proposedLines ?? [];
  if (lines.length === 0) return true;
  const bad = lines.filter(isPlaceholderDish).length;
  return bad >= Math.ceil(lines.length * 0.4);
}

export function buildOutsideWorldBankLines(args: {
  courses: string[];
  cuisinePreferences?: string[];
  planningGuests: number;
}): SilaCulinaryMenuLine[] {
  const guests = Math.max(1, args.planningGuests || 1);
  const lines: SilaCulinaryMenuLine[] = [];
  let sort = 0;
  for (const course of args.courses) {
    const dishes = ARABIC_BANK[course] || ARABIC_BANK["Main Courses"];
    const take = /starter|main/i.test(course) ? 2 : 1;
    for (const dish of dishes.slice(0, take)) {
      const uptake = /drink|beverage/i.test(course) ? 100 : 60;
      const portions = Math.ceil(guests * (uptake / 100));
      lines.push({
        id: `ext-${sort}-${dish.replace(/\s+/g, "-").toLowerCase()}`,
        menuId: "",
        courseName: course,
        sortOrder: sort++,
        itemRole: "STANDARD",
        isLocked: false,
        recipeId: null,
        recipeCode: null,
        recipeVersion: null,
        recipeVersionOutdated: false,
        recipeDraftId: null,
        dishName: dish,
        customerDescription: null,
        serviceStyle: "BUFFET",
        uptakePercent: uptake,
        servingFrequency: 1,
        portionSize: /drink|beverage/i.test(course) ? 150 : 1,
        portionUom: /drink|beverage/i.test(course) ? "ML" : "PORTION",
        allocatedPortions: null,
        manualPortionsOverride: null,
        plannedPortions: portions,
        isBeverage: /drink|beverage/i.test(course),
        servingsPerGuest: 1,
        servingVolumeMl: null,
        containerSizeMl: null,
        liveStationName: null,
        verifiedStationCapacityPerHour: null,
        lineStatus: "RECIPE_REQUIRED",
        unitCostPerPortion: null,
        estimatedLineCost: null,
        costVisible: false,
        notes: "Outside-world banquet idea via SILA Culinary Intelligence.",
        dietaryTags: [],
        verifiedAllergens: [],
        allergenUnknown: true,
        allergenVerified: false,
      });
    }
  }
  return lines;
}

/** Prefer engine / API dishes; replace Chef placeholders & Recipe Master matches. */
export function sanitizeOutsideWorldResult(
  result: SilaCulinaryAiMenuGenerateResult,
  args: { courses: string[]; cuisinePreferences?: string[]; planningGuests: number },
): SilaCulinaryAiMenuGenerateResult {
  const kept = (result.proposedLines || [])
    .filter((line) => !isPlaceholderDish(line))
    .map((line) => ({
      ...line,
      recipeId: null,
      recipeCode: null,
      recipeVersion: null,
      recipeDraftId: null,
      lineStatus: "RECIPE_REQUIRED" as const,
      notes: line.notes?.includes("Recipe Master")
        ? "Outside-world banquet idea via SILA Culinary Intelligence."
        : line.notes,
    }));

  const covered = new Set(kept.map((l) => (l.courseName || "").trim().toLowerCase()));
  const bank = buildOutsideWorldBankLines(args);
  for (const course of args.courses) {
    if (covered.has(course.trim().toLowerCase())) continue;
    const fillers = bank.filter((b) => b.courseName === course);
    kept.push(...fillers);
  }

  if (kept.length < Math.max(3, args.courses.length) || needsOutsideWorldRepair({ ...result, proposedLines: kept })) {
    const replaced = buildOutsideWorldBankLines(args);
    return {
      ...result,
      menuTitle: result.menuTitle?.includes("Outside") ? result.menuTitle : "Outside-world banquet ideas",
      menuDescription: "SILA Culinary Intelligence outside-world banquet ideas (not Recipe Master).",
      providerUsed: "SILA_CULINARY_INTELLIGENCE",
      modelUsed: result.modelUsed || "outside-world-v1",
      explanation: `Proposed ${replaced.length} outside-world dish ideas for Create Recipe.`,
      missingRecipeCount: replaced.length,
      proposedLines: replaced,
    };
  }

  return {
    ...result,
    providerUsed: result.providerUsed === "LOCAL_DETERMINISTIC" ? "SILA_CULINARY_INTELLIGENCE" : result.providerUsed,
    explanation:
      result.explanation?.includes("Phase 1A")
        ? `Proposed ${kept.length} outside-world dish ideas via SILA Culinary Intelligence.`
        : result.explanation,
    missingRecipeCount: kept.length,
    proposedLines: kept,
  };
}

/** Empty shell so sanitize can always fill the outside-world bank. */
export function emptyOutsideWorldResult(
  guests: number,
): SilaCulinaryAiMenuGenerateResult {
  return {
    menuTitle: "Outside-world banquet ideas",
    menuDescription: "SILA Culinary Intelligence outside-world banquet ideas (not Recipe Master).",
    planningGuests: Math.max(1, guests || 1),
    estimatedTotalCost: 0,
    currency: "AED",
    providerUsed: "SILA_CULINARY_INTELLIGENCE",
    modelUsed: "outside-world-v1",
    clarificationQuestions: [],
    budgetWarnings: [],
    dietaryCoverage: {},
    missingRecipeCount: 0,
    explanation: "Proposed outside-world banquet ideas via SILA Culinary Intelligence.",
    proposedLines: [],
  };
}

/** Direct culinary-engine call (dev proxy) — bypasses stale Buyer ExternalOnly binary. */
export async function generateOutsideWorldViaEngine(args: {
  eventType: string;
  eventTheme: string;
  brief: string;
  guests: number;
  serviceStyle: string;
  cuisinePreferences: string[];
  courses: string[];
  strategy: string;
  /** Abort hanging engine calls so Menu Studio can fall back to the local bank. */
  timeoutMs?: number;
}): Promise<SilaCulinaryAiMenuGenerateResult | null> {
  const timeoutMs = args.timeoutMs ?? 12_000;
  const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer =
    ctrl && timeoutMs > 0
      ? setTimeout(() => {
          try {
            ctrl.abort();
          } catch {
            /* ignore */
          }
        }, timeoutMs)
      : null;
  try {
    const res = await fetch("/culinary-engine/v1/menus/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: ctrl?.signal,
      body: JSON.stringify({
        event_type: args.eventType,
        event_theme: args.eventTheme,
        natural_language_brief: args.brief,
        guaranteed_guests: args.guests,
        additional_allowance_percent: 0,
        service_style: args.serviceStyle || "BUFFET",
        cuisine_preferences: args.cuisinePreferences,
        required_courses: args.courses,
        required_dietary_tags: [],
        excluded_allergens: [],
        strategy: args.strategy,
        allow_missing_recipe_suggestions: true,
        external_only: true,
        preferred_provider: "GEMINI",
        locked_recipe_ids: [],
        catalog: [],
        provider_config: {
          tenant_id: "sila-event-studio",
          operating_mode: "HYBRID",
          tenant_external_ai_allowed: true,
          local_enabled: false,
          gemini_enabled: true,
          gemini_model: "gemini-2.5-flash",
          claude_enabled: false,
          task_routing: { MENU_GENERATION: "GEMINI" },
          timeout_seconds: Math.max(5, Math.ceil(timeoutMs / 1000)),
        },
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const lines = (data.lines || []).map((ln: Record<string, unknown>, idx: number) => {
      const course = String(ln.course_name || "Main Courses");
      const isBev = /drink|beverage/i.test(course);
      return {
        id: `eng-${idx}`,
        menuId: "",
        courseName: course,
        sortOrder: idx,
        itemRole: "STANDARD",
        isLocked: false,
        recipeId: null,
        recipeCode: null,
        recipeVersion: null,
        recipeVersionOutdated: false,
        recipeDraftId: null,
        dishName: String(ln.dish_name || ""),
        customerDescription: null,
        serviceStyle: args.serviceStyle || "BUFFET",
        uptakePercent: Number(ln.uptake_percent ?? 60),
        servingFrequency: 1,
        portionSize: isBev ? 150 : 1,
        portionUom: isBev ? "ML" : "PORTION",
        allocatedPortions: null,
        manualPortionsOverride: null,
        plannedPortions: Number(ln.planned_portions ?? args.guests),
        isBeverage: isBev,
        servingsPerGuest: 1,
        servingVolumeMl: null,
        containerSizeMl: null,
        liveStationName: null,
        verifiedStationCapacityPerHour: null,
        lineStatus: "RECIPE_REQUIRED",
        unitCostPerPortion: null,
        estimatedLineCost: null,
        costVisible: false,
        notes: String(ln.rationale || "Outside-world banquet idea via SILA Culinary Intelligence."),
        dietaryTags: [],
        verifiedAllergens: [],
        allergenUnknown: true,
        allergenVerified: false,
      } satisfies SilaCulinaryMenuLine;
    });

    return {
      menuTitle: String(data.menu_title || "Outside-world banquet ideas"),
      menuDescription: String(data.menu_description || ""),
      planningGuests: Number(data.planning_guests || args.guests),
      estimatedTotalCost: Number(data.estimated_total_cost || 0),
      currency: String(data.currency || "AED"),
      providerUsed: "SILA_CULINARY_INTELLIGENCE",
      modelUsed: String(data.model_used || data.provider_used || "outside-world"),
      clarificationQuestions: data.clarification_questions || [],
      budgetWarnings: data.budget_warnings || [],
      dietaryCoverage: data.dietary_coverage || {},
      missingRecipeCount: lines.length,
      explanation: String(data.explanation || `Proposed ${lines.length} outside-world dish ideas.`),
      proposedLines: lines,
    } as SilaCulinaryAiMenuGenerateResult;
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}
