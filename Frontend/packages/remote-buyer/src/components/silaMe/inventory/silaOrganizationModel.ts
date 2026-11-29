import type { SilaFieldOrigin, SilaLocationTypeTemplate } from "../../../api/silaMe/silaOrganizationApi";

/** Pure helpers of Location Master 2.1: field origins, template filtering and form payload rules. */

export const ORIGIN_LABELS: Record<SilaFieldOrigin, string> = {
  DEFAULT: "Automatically defaulted",
  INHERITED: "Inherited",
  MANUAL: "Manually overridden",
};

export const ORIGIN_SHORT: Record<SilaFieldOrigin, string> = { DEFAULT: "Defaulted", INHERITED: "Inherited", MANUAL: "Manual" };

export type OriginMap = Record<string, SilaFieldOrigin>;

export const readOrigin = (origins: OriginMap, field: string): SilaFieldOrigin | null => origins[field] ?? null;

/**
 * A field already holding a value without a recorded origin was typed by a user (or came from an earlier version),
 * so it counts as manual and a default never replaces it silently.
 */
export const effectiveOrigin = (origins: OriginMap, field: string, value: string | null | undefined): SilaFieldOrigin | null =>
  origins[field] ?? ((value ?? "").trim() ? "MANUAL" : null);

/** True when a default may be written into the field without asking. */
export const canApplyDefault = (origins: OriginMap, field: string, value: string | null | undefined): boolean => {
  const origin = effectiveOrigin(origins, field, value);
  return origin === null || origin === "DEFAULT" || origin === "INHERITED";
};

export const normalizeOrigins = (raw: Record<string, string> | null | undefined): OriginMap => {
  const result: OriginMap = {};
  Object.entries(raw ?? {}).forEach(([field, origin]) => {
    if (origin === "DEFAULT" || origin === "INHERITED" || origin === "MANUAL") result[field] = origin;
  });
  return result;
};

/** The templates a saved location may change to: the same base type keeps its outlet and parent rules intact. */
export const templatesForChange = (templates: SilaLocationTypeTemplate[], currentCode: string | null | undefined, baseType: string): SilaLocationTypeTemplate[] =>
  templates.filter((template) => template.baseType === baseType && (template.isActive || template.code === currentCode));

/** Templates of an operational location: a property is maintained as a property, not as a location. */
export const operationalTemplates = (templates: SilaLocationTypeTemplate[]): SilaLocationTypeTemplate[] =>
  templates.filter((template) => template.baseType !== "PROPERTY" && template.isActive);

export const findTemplate = (templates: SilaLocationTypeTemplate[], code: string | null | undefined): SilaLocationTypeTemplate | null =>
  templates.find((template) => template.code === code) ?? null;

/** The template code best matching a legacy location that has none yet. */
export const legacyTemplateCode = (locationType: string, storeCategory?: string | null): string | null => {
  if (locationType === "VENUE") return null;
  if (locationType === "OUTLET") return "OUTLET";
  return storeCategory === "BEVERAGE" ? "BEVERAGE_STORE" : "MAIN_STORE";
};

export const timeZones = (): string[] => {
  const supported = (Intl as unknown as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf;
  const zones = supported ? supported("timeZone") : [];
  return zones.length > 0 ? zones : ["UTC", "Asia/Dubai", "Asia/Riyadh", "Asia/Kolkata", "Europe/London", "America/New_York"];
};

export const trimmedOrNull = (value: string | null | undefined): string | null => {
  const trimmed = (value ?? "").trim();
  return trimmed ? trimmed : null;
};

/** Origins to send: only fields that have a recorded origin. */
export const originsPayload = (origins: OriginMap): Record<string, string> => ({ ...origins });

export const userSummary = (user: { name: string; email: string; userType: string; isActive: boolean }): string =>
  `${user.name}${user.email ? ` · ${user.email}` : ""} · ${user.userType === "MOBILE" ? "Mobile" : "Cloud"}${user.isActive ? "" : " · Inactive"}`;

export const EMPTY_GUID = "00000000-0000-0000-0000-000000000000";

type DefaultField = "locationCategory" | "businessUnit" | "timeZone" | "address" | "description";

interface DefaultsLike {
  category: { value?: string | null; origin: string };
  businessUnit: { value?: string | null; origin: string };
  timeZone: { value?: string | null; origin: string };
  address: { value?: string | null; origin: string };
  description: { value?: string | null; origin: string };
}

const DEFAULT_SOURCES: Array<[DefaultField, keyof DefaultsLike]> = [
  ["locationCategory", "category"],
  ["businessUnit", "businessUnit"],
  ["timeZone", "timeZone"],
  ["address", "address"],
  ["description", "description"],
];

const asOrigin = (value: string): SilaFieldOrigin => (value === "INHERITED" ? "INHERITED" : "DEFAULT");

/**
 * Writes the server defaults into a location form. A field the user filled in (origin MANUAL, or a value without an
 * origin) is never replaced; the others take the default and record where it came from.
 */
export const applyOrganizationDefaults = <T extends { fieldOrigins?: Record<string, string> | null } & Partial<Record<DefaultField, string | null>>>(
  form: T,
  defaults: DefaultsLike,
): T => {
  const origins = normalizeOrigins(form.fieldOrigins);
  const next: T = { ...form };
  DEFAULT_SOURCES.forEach(([field, source]) => {
    const proposed = defaults[source];
    if (!proposed.value || !proposed.value.trim()) return;
    if (!canApplyDefault(origins, field, form[field] as string | null | undefined)) return;
    (next as Record<string, unknown>)[field] = proposed.value;
    origins[field] = asOrigin(proposed.origin);
  });
  next.fieldOrigins = origins;
  return next;
};

/** A user edit: the value is the user's from now on. An emptied field drops its origin so a default can return. */
export const markManual = (origins: OriginMap, field: string, value: string | null | undefined): OriginMap => {
  const next = { ...origins };
  if ((value ?? "").trim()) next[field] = "MANUAL";
  else delete next[field];
  return next;
};

export const slugCode = (name: string): string => name.trim().toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40);

/** The user fields of a write payload: null keeps the saved user, the empty id clears it. */
export const userPayload = (
  user: { userId: string; userType: string } | null,
  savedUserId: string | null | undefined,
): { id: string | null; type: string | null } => {
  if (user) return { id: user.userId, type: user.userType };
  return savedUserId ? { id: EMPTY_GUID, type: null } : { id: null, type: null };
};

export const contactDetailsOf = (user: { email: string; mobileNumber?: string | null; telephoneNumber?: string | null } | null): string =>
  user ? [user.email, user.mobileNumber, user.telephoneNumber].filter((part) => (part ?? "").trim()).join(" · ") : "";

/** The write payload of a saved location, used to move it to another property without touching its other values. */
export const locationToWrite = (location: import("../../../api/silaMe/silaInventoryApi").SilaLocation, propertyId: string): import("../../../api/silaMe/silaInventoryApi").SilaLocationWrite => ({
  propertyId,
  locationCode: location.locationCode,
  locationName: location.locationName,
  locationType: location.locationType,
  outletId: null,
  storeCategory: location.storeCategory ?? null,
  storageLocationCode: location.storageLocationCode ?? null,
  transferEnabled: location.transferEnabled,
  salesEnabled: location.salesEnabled,
  parentLocationId: null,
  glAccount: location.glAccount ?? null,
  costCenter: location.costCenter ?? null,
  profitCenter: location.profitCenter ?? null,
});
