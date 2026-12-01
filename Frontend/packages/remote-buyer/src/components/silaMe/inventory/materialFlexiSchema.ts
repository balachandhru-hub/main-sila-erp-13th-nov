import type { SilaMaterialFilters, SilaMaterialLookupField, SilaMaterialLookupValue } from "../../../api/silaMe/silaInventoryApi";
import type { FlexiFieldDef, FlexiOption, FlexiSmartResult, FlexiValue, FlexiValues, FlexiView } from "../flexiFilter/flexiFilterTypes";
import { codeWithDescription } from "./silaMaterialLabel";

/** The Flexi Filter fields of the Material Master. Only fields the material data and the API really support are listed. */
export const MATERIAL_FLEXI_FIELDS: FlexiFieldDef[] = [
  { id: "materialGroup", label: "Material Group", kind: "lookup", multiple: true, excludable: true, defaultVisible: true, placeholder: "Any group", help: "Search by code or description" },
  { id: "productCategory", label: "Material Category", kind: "lookup", multiple: true, excludable: true, defaultVisible: true, placeholder: "Any category" },
  { id: "productType", label: "Product Type", kind: "lookup", multiple: true, excludable: true, defaultVisible: true, placeholder: "Any type" },
  { id: "companyCode", label: "Company Code", kind: "lookup", multiple: true, excludable: true, defaultVisible: true, placeholder: "Any company" },
  { id: "plant", label: "Plant", kind: "lookup", multiple: true, excludable: true, defaultVisible: true, placeholder: "Any plant", help: "Plants where the material is stocked" },
  {
    id: "priceStatus",
    label: "Material Status",
    kind: "enum",
    defaultVisible: true,
    placeholder: "Any status",
    help: "Price approval status",
    options: [
      { value: "APPROVED", label: "Approved" },
      { value: "PENDING_APPROVAL", label: "Pending approval" },
      { value: "MISSING", label: "Missing price" },
    ],
  },
  { id: "materialCode", label: "Material Code", kind: "text", placeholder: "Material code" },
  { id: "description", label: "Material Description", kind: "text", placeholder: "Description" },
  { id: "baseUom", label: "Base Unit", kind: "lookup", multiple: true, excludable: true, placeholder: "Any unit", help: "Base unit of measure" },
  { id: "source", label: "Source System", kind: "lookup", multiple: true, excludable: true, placeholder: "Any source", help: "Where the material came from (SAP, manual...)" },
  { id: "unitPrice", label: "Unit Price", kind: "number", help: "Approved cost per base unit" },
  { id: "createdDate", label: "Created Date", kind: "date" },
  { id: "modifiedDate", label: "Last Modified", kind: "date" },
  { id: "inventoryOnly", label: "Inventory Item", kind: "boolean", flagLabel: "Inventory items only", help: "Materials stocked in locations" },
  { id: "noPlant", label: "Missing Plant Assignment", kind: "boolean", flagLabel: "Missing plant assignment", help: "Materials not stocked in any plant" },
];

const LOOKUP_FIELDS: ReadonlySet<string> = new Set(["materialGroup", "productCategory", "productType", "companyCode", "plant", "source", "baseUom"]);

export const isLookupField = (id: string): id is SilaMaterialLookupField => LOOKUP_FIELDS.has(id);

export const toLookupOption = (item: SilaMaterialLookupValue): FlexiOption => ({
  value: item.value,
  label: codeWithDescription(item.value, item.description) + (!item.description && item.sample ? ` · ${item.sample}` : ""),
  hint: item.count !== undefined ? item.count.toLocaleString() : null,
});

const list = (value: FlexiValue | undefined): string => (value?.values ?? []).join(",");

/** The server filter of the Flexi Filter values and the global search. One shape drives the page, the count and the export. */
export const toMaterialFilters = (values: FlexiValues, search: string): SilaMaterialFilters => {
  const exclude: string[] = [];
  const pick = (id: string): string | undefined => {
    const value = values[id];
    if (!value?.values?.length) return undefined;
    if (value.op === "notIn") exclude.push(id);
    return list(value);
  };
  const filters: SilaMaterialFilters = {
    search: search.trim() || undefined,
    inventoryOnly: values.inventoryOnly?.flag ? true : undefined,
    priceStatus: values.priceStatus?.values?.[0] || undefined,
    materialGroup: pick("materialGroup"),
    productCategory: pick("productCategory"),
    productType: pick("productType"),
    companyCode: pick("companyCode"),
    plant: pick("plant"),
    source: pick("source"),
    baseUom: pick("baseUom"),
    noPlant: values.noPlant?.flag ? true : undefined,
    minPrice: values.unitPrice?.min?.trim() || undefined,
    maxPrice: values.unitPrice?.max?.trim() || undefined,
    createdFrom: values.createdDate?.from || undefined,
    createdTo: values.createdDate?.to || undefined,
    modifiedFrom: values.modifiedDate?.from || undefined,
    modifiedTo: values.modifiedDate?.to || undefined,
  };
  if (exclude.length > 0) filters.exclude = exclude.join(",");
  const code = values.materialCode;
  if (code?.op === "isEmpty" || code?.op === "isNotEmpty" || code?.text?.trim()) {
    filters.materialCode = code.text?.trim() || undefined;
    filters.materialCodeOp = code.op ?? "contains";
  }
  const description = values.description;
  if (description?.op === "isEmpty" || description?.op === "isNotEmpty" || description?.text?.trim()) {
    filters.description = description.text?.trim() || undefined;
    filters.descriptionOp = description.op ?? "contains";
  }
  return filters;
};

export const hasMaterialFilters = (filters: SilaMaterialFilters): boolean =>
  Object.values(filters).some((value) => value !== undefined && value !== "" && value !== false);

export interface MaterialQuickFilter {
  id: string;
  label: string;
  fieldId: string;
  value: FlexiValue;
}

/** One click filters that set a single field of the Flexi Filter; each is real data, never a fixed count. */
export const MATERIAL_QUICK_FILTERS: MaterialQuickFilter[] = [
  { id: "approved", label: "Approved", fieldId: "priceStatus", value: { values: ["APPROVED"] } },
  { id: "pending", label: "Pending Approval", fieldId: "priceStatus", value: { values: ["PENDING_APPROVAL"] } },
  { id: "missing-price", label: "Missing Price", fieldId: "priceStatus", value: { values: ["MISSING"] } },
  { id: "missing-plant", label: "Missing Plant Assignment", fieldId: "noPlant", value: { flag: true } },
];

export const isQuickFilterOn = (quick: MaterialQuickFilter, values: FlexiValues): boolean => {
  const current = values[quick.fieldId];
  return quick.value.flag ? current?.flag === true : current?.values?.[0] === quick.value.values?.[0];
};

export const toggleQuickFilter = (quick: MaterialQuickFilter, values: FlexiValues): FlexiValues => {
  const next = { ...values };
  if (isQuickFilterOn(quick, values)) delete next[quick.fieldId];
  else next[quick.fieldId] = quick.value;
  return next;
};

export const MATERIAL_BUILT_IN_VIEWS: FlexiView[] = [
  { id: "builtin:standard", name: "Standard View", builtIn: true, values: {} },
  { id: "builtin:approved-inventory", name: "Approved Inventory", builtIn: true, values: { priceStatus: { values: ["APPROVED"] }, inventoryOnly: { flag: true } } },
  { id: "builtin:pending", name: "Pending Approval", builtIn: true, values: { priceStatus: { values: ["PENDING_APPROVAL"] } } },
  { id: "builtin:missing-price", name: "Missing Price", builtIn: true, values: { priceStatus: { values: ["MISSING"] } } },
  { id: "builtin:missing-plant", name: "Missing Plant Assignment", builtIn: true, values: { noPlant: { flag: true } } },
];

const STOP_WORDS = new Set([
  "show", "me", "all", "the", "and", "for", "with", "that", "are", "have", "has", "from", "where", "list", "find", "which", "any", "who",
  "material", "materials", "item", "items", "of", "in", "on", "by", "to", "not", "only", "also", "please", "get", "give", "need", "want",
  "code", "codes", "price", "priced", "cost", "status", "plant", "plants", "company", "created", "modified", "updated", "approved", "pending",
  "approval", "inventory", "stocked", "last", "days", "day", "today", "than", "more", "less", "above", "below", "over", "under", "greater",
  "assigned", "assignment", "assignments", "missing", "without", "unassigned", "stock", "is", "a", "an", "it", "its", "at", "no", "or",
]);

const UNSUPPORTED: Array<[RegExp, string]> = [
  [/\b(image|images|picture|pictures|photo|photos)\b/, "Image availability is not a supported filter, so it was ignored."],
  [/\b(supplier|vendor|brand)\b/, "Supplier and brand are not filterable in the Material Master, so they were ignored."],
  [/\binactive|deactivated|blocked\b/, "Inactive materials are not part of the Material Master list, so that was ignored."],
];

export type SmartLookup = (field: SilaMaterialLookupField, search: string) => Promise<SilaMaterialLookupValue[]>;

const DAY_PRESETS: Array<[RegExp, "today" | "last7" | "last30"]> = [
  [/\btoday\b/, "today"],
  [/\b(?:last|past)\s+7\s+days\b|\bthis week\b/, "last7"],
  [/\b(?:last|past)\s+30\s+days\b|\bthis month\b/, "last30"],
];

/**
 * A rule based Smart Filter: it turns a sentence into the same structured values the panel edits, only for supported
 * fields. It never builds a query itself, so the server validates the result like any other filter, and no model is called.
 */
export const parseMaterialSmartFilter = async (
  text: string,
  lookup: SmartLookup,
  now: Date = new Date(),
): Promise<FlexiSmartResult> => {
  let rest = ` ${text.toLowerCase().replace(/[“”"]/g, " ")} `;
  const values: FlexiValues = {};
  const notes: string[] = [];
  const take = (pattern: RegExp): RegExpMatchArray | null => {
    const match = rest.match(pattern);
    if (match) rest = rest.replace(pattern, " ");
    return match;
  };

  for (const [pattern, note] of UNSUPPORTED) if (pattern.test(rest)) notes.push(note);

  if (take(/\b(?:without|no|missing|unassigned)\s+(?:a\s+)?plants?(?:\s+assignments?)?\b/)) values.noPlant = { flag: true };
  if (take(/\b(?:missing|without|no)\s+(?:a\s+)?(?:price|cost)s?\b/)) values.priceStatus = { values: ["MISSING"] };
  else if (take(/\b(?:pending|awaiting|waiting)\b(?:\s+(?:for\s+)?approvals?)?/)) values.priceStatus = { values: ["PENDING_APPROVAL"] };
  else if (take(/\bapproved\b/)) values.priceStatus = { values: ["APPROVED"] };
  if (take(/\b(?:inventory|stocked|stock)\s+items?\b|\binventory\b/)) values.inventoryOnly = { flag: true };

  const plants = take(/\bplants?\s+((?:\w*\d\w*)(?:\s*(?:,|and|&)\s*\w*\d\w*)*)/);
  if (plants) {
    const codes = plants[1].split(/\s*(?:,|and|&)\s*/).map((code) => code.trim().toUpperCase()).filter(Boolean);
    values.plant = { op: "in", values: codes, labels: Object.fromEntries(codes.map((code) => [code, code])) };
  }
  const company = take(/\bcompany(?:\s+codes?)?\s+(\w*\d\w*)/);
  if (company) {
    const code = company[1].toUpperCase();
    values.companyCode = { op: "in", values: [code], labels: { [code]: code } };
  }

  const above = take(/\b(?:price|priced|cost)\b[^\d]{0,24}?\b(?:above|over|greater than|more than)\s*(\d+(?:\.\d+)?)/);
  const below = take(/\b(?:price|priced|cost)\b[^\d]{0,24}?\b(?:below|under|less than)\s*(\d+(?:\.\d+)?)/);
  if (above || below) values.unitPrice = { min: above?.[1], max: below?.[1] };

  for (const [field, id, label] of [["created", "createdDate", "Created"], ["modified|updated|changed", "modifiedDate", "Last Modified"]] as const) {
    const scope = rest.match(new RegExp(`\\b(?:${field})\\b([^,.;]*)`));
    if (!scope) continue;
    const preset = DAY_PRESETS.find(([pattern]) => pattern.test(scope[1]));
    if (preset) {
      const days = preset[1] === "today" ? 0 : preset[1] === "last7" ? 6 : 29;
      const from = new Date(now);
      from.setDate(from.getDate() - days);
      const iso = (date: Date) => `${date.getFullYear()}-${`${date.getMonth() + 1}`.padStart(2, "0")}-${`${date.getDate()}`.padStart(2, "0")}`;
      values[id] = { op: preset[1], from: iso(from), to: iso(now) };
      rest = rest.replace(scope[0], " ");
    } else notes.push(`${label} date needs "today", "last 7 days" or "last 30 days".`);
  }

  const words = [...new Set(rest.split(/[^a-z0-9&]+/).filter((word) => word.length >= 3 && !STOP_WORDS.has(word) && !/^\d+$/.test(word)))].slice(0, 4);
  for (const word of words) {
    let matched = false;
    for (const [field, id] of [["materialGroup", "materialGroup"], ["productCategory", "productCategory"], ["productType", "productType"]] as const) {
      const found = (await lookup(field, word)).slice(0, 20);
      if (found.length === 0) continue;
      matched = true;
      const current = values[id] ?? { op: "in", values: [], labels: {} };
      for (const item of found) {
        if (!current.values?.includes(item.value)) current.values = [...(current.values ?? []), item.value];
        current.labels = { ...current.labels, [item.value]: toLookupOption(item).label };
      }
      values[id] = current;
    }
    if (!matched) notes.push(`No material group, category or type matches "${word}".`);
  }

  return { values, notes };
};
