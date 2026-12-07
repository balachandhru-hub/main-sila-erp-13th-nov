/** Reusable schema, values and pure helpers of the SILA Flexi Filter. No UI, no API: shared by the panel, the chips and the tests. */

export type FlexiFieldKind = "lookup" | "text" | "number" | "date" | "boolean" | "enum";
export type FlexiTextOp = "contains" | "equals" | "startsWith" | "endsWith" | "isEmpty" | "isNotEmpty";
export type FlexiDatePreset = "" | "today" | "last7" | "last30" | "custom";

export interface FlexiOption {
  value: string;
  label: string;
  hint?: string | null;
}

/** One filterable field. A screen declares its fields once; the panel, chips, Adapt Filters and saved views derive from it. */
export interface FlexiFieldDef {
  id: string;
  label: string;
  kind: FlexiFieldKind;
  /** lookup: several values can be picked (any of them matches). */
  multiple?: boolean;
  /** lookup: the user can also exclude the picked values. */
  excludable?: boolean;
  /** enum: the fixed choices. lookup fields load their values from the server instead. */
  options?: FlexiOption[];
  textOps?: FlexiTextOp[];
  /** Shown in the panel before the user adapts the filters. */
  defaultVisible?: boolean;
  placeholder?: string;
  /** Hidden for users without this permission (see the `can` prop of the panel). */
  permission?: string;
  /** Disabled until the field with this id has a value. */
  dependsOn?: string;
  /** Short hint under the label, used by the Adapt Filters dialog. */
  help?: string;
  /** Label of the on state of a boolean field. */
  flagLabel?: string;
}

export interface FlexiValue {
  /** lookup: "in" | "notIn"; text: a text operator; date: a preset. */
  op?: string;
  values?: string[];
  /** Display labels of the picked lookup values, kept so chips and the summary survive pagination of the lookup. */
  labels?: Record<string, string>;
  text?: string;
  min?: string;
  max?: string;
  from?: string;
  to?: string;
  flag?: boolean;
}

export type FlexiValues = Record<string, FlexiValue>;

export interface FlexiLayout {
  order: string[];
  visible: string[];
  pinned: string[];
}

export interface FlexiView {
  id: string;
  name: string;
  values: FlexiValues;
  layout?: FlexiLayout;
  /** Screen state saved with the view, such as the Table / Cards / Compact choice. */
  extra?: Record<string, unknown>;
  builtIn?: boolean;
}

export interface FlexiPreferences {
  v: 1;
  layout: FlexiLayout | null;
  views: FlexiView[];
  defaultViewId: string | null;
}

/** What the Smart Filter understood of a sentence: structured values to review as chips, plus what it could not use. */
export interface FlexiSmartResult {
  values: FlexiValues;
  notes: string[];
}

export const EMPTY_PREFERENCES: FlexiPreferences = { v: 1, layout: null, views: [], defaultViewId: null };

export const TEXT_OP_LABELS: Record<FlexiTextOp, string> = {
  contains: "Contains",
  equals: "Equals",
  startsWith: "Starts with",
  endsWith: "Ends with",
  isEmpty: "Is empty",
  isNotEmpty: "Is not empty",
};

export const ALL_TEXT_OPS: FlexiTextOp[] = ["contains", "equals", "startsWith", "endsWith", "isEmpty", "isNotEmpty"];

export const DATE_PRESET_LABELS: Record<Exclude<FlexiDatePreset, "">, string> = {
  today: "Today",
  last7: "Last 7 days",
  last30: "Last 30 days",
  custom: "Custom range",
};

const isoDate = (date: Date): string => {
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
};

/** The from / to dates of a date preset, as of `now`. */
export const datePresetRange = (preset: FlexiDatePreset, now: Date = new Date()): { from: string; to: string } => {
  const end = isoDate(now);
  if (preset === "today") return { from: end, to: end };
  const days = preset === "last7" ? 6 : preset === "last30" ? 29 : 0;
  if (days === 0) return { from: "", to: "" };
  const start = new Date(now);
  start.setDate(start.getDate() - days);
  return { from: isoDate(start), to: end };
};

export const isFilled = (def: FlexiFieldDef, value?: FlexiValue): boolean => {
  if (!value) return false;
  switch (def.kind) {
    case "lookup":
    case "enum":
      return (value.values?.length ?? 0) > 0;
    case "text":
      return !!value.text?.trim() || value.op === "isEmpty" || value.op === "isNotEmpty";
    case "number":
      return !!value.min?.trim() || !!value.max?.trim();
    case "date":
      return !!value.from || !!value.to;
    case "boolean":
      return value.flag === true;
    default:
      return false;
  }
};

/** Drops the fields that hold nothing, so values compare and serialize without empty shells. */
export const compactValues = (defs: FlexiFieldDef[], values: FlexiValues): FlexiValues => {
  const result: FlexiValues = {};
  for (const def of defs) {
    if (isFilled(def, values[def.id])) result[def.id] = values[def.id];
  }
  return result;
};

export const activeFieldCount = (defs: FlexiFieldDef[], values: FlexiValues): number =>
  defs.filter((def) => isFilled(def, values[def.id])).length;

export const sameValues = (defs: FlexiFieldDef[], left: FlexiValues, right: FlexiValues): boolean =>
  JSON.stringify(stable(compactValues(defs, left))) === JSON.stringify(stable(compactValues(defs, right)));

const stable = (values: FlexiValues): unknown =>
  Object.keys(values)
    .sort()
    .map((id) => [id, { ...values[id], values: values[id].values ? [...values[id].values].sort() : undefined, labels: undefined }]);

export interface FlexiChip {
  key: string;
  fieldId: string;
  /** "Material Group: Beer" or "Material Group: 8 selected". */
  text: string;
  /** Set on a chip of one value of a multi value field; removing it keeps the other values. */
  value?: string;
  /** Set on a summary chip: the values it stands for, to inspect them. */
  summaryValues?: Array<{ value: string; label: string }>;
}

const MAX_INDIVIDUAL_CHIPS = 3;

const labelOf = (value: FlexiValue, code: string): string => value.labels?.[code] || code;

export const buildChips = (defs: FlexiFieldDef[], values: FlexiValues): FlexiChip[] => {
  const chips: FlexiChip[] = [];
  for (const def of defs) {
    const value = values[def.id];
    if (!value || !isFilled(def, value)) continue;
    const excluded = def.kind === "lookup" && value.op === "notIn";
    const name = `${excluded ? "Not " : ""}${def.label}`;
    if (def.kind === "lookup" || def.kind === "enum") {
      const picked = value.values ?? [];
      if (picked.length <= MAX_INDIVIDUAL_CHIPS) {
        for (const code of picked) {
          const label = def.kind === "enum" ? def.options?.find((option) => option.value === code)?.label ?? code : labelOf(value, code);
          chips.push({ key: `${def.id}:${code}`, fieldId: def.id, value: code, text: `${name}: ${label}` });
        }
      } else {
        chips.push({
          key: `${def.id}:*`,
          fieldId: def.id,
          text: `${name}: ${picked.length} selected`,
          summaryValues: picked.map((code) => ({ value: code, label: labelOf(value, code) })),
        });
      }
    } else if (def.kind === "text") {
      const op = (value.op as FlexiTextOp | undefined) ?? "contains";
      const text = op === "isEmpty" || op === "isNotEmpty" ? TEXT_OP_LABELS[op] : `${TEXT_OP_LABELS[op].toLowerCase()} "${value.text?.trim()}"`;
      chips.push({ key: def.id, fieldId: def.id, text: `${def.label} ${text}` });
    } else if (def.kind === "number") {
      const min = value.min?.trim();
      const max = value.max?.trim();
      const range = min && max ? `${min} – ${max}` : min ? `≥ ${min}` : `≤ ${max}`;
      chips.push({ key: def.id, fieldId: def.id, text: `${def.label}: ${range}` });
    } else if (def.kind === "date") {
      const preset = value.op && value.op !== "custom" ? DATE_PRESET_LABELS[value.op as Exclude<FlexiDatePreset, "">] : null;
      const range = preset ?? (value.from && value.to ? `${value.from} – ${value.to}` : value.from ? `from ${value.from}` : `until ${value.to}`);
      chips.push({ key: def.id, fieldId: def.id, text: `${def.label}: ${range}` });
    } else {
      chips.push({ key: def.id, fieldId: def.id, text: def.flagLabel ?? `${def.label}: Yes` });
    }
  }
  return chips;
};

/** The values after one chip (or one value of a summary chip) was removed. */
export const removeChip = (values: FlexiValues, chip: FlexiChip, singleValue?: string): FlexiValues => {
  const next: FlexiValues = { ...values };
  const current = next[chip.fieldId];
  const target = singleValue ?? chip.value;
  if (current?.values && target !== undefined) {
    const remaining = current.values.filter((code) => code !== target);
    if (remaining.length > 0) {
      next[chip.fieldId] = { ...current, values: remaining };
      return next;
    }
  }
  delete next[chip.fieldId];
  return next;
};

export const defaultLayout = (defs: FlexiFieldDef[]): FlexiLayout => ({
  order: defs.map((def) => def.id),
  visible: defs.filter((def) => def.defaultVisible).map((def) => def.id),
  pinned: [],
});

/** A stored layout made safe for the current schema: unknown fields dropped, new fields appended and hidden. */
export const normalizeLayout = (defs: FlexiFieldDef[], raw?: Partial<FlexiLayout> | null): FlexiLayout => {
  const known = new Set(defs.map((def) => def.id));
  const base = defaultLayout(defs);
  if (!raw) return base;
  const order = (raw.order ?? []).filter((id, index, all) => known.has(id) && all.indexOf(id) === index);
  for (const id of base.order) if (!order.includes(id)) order.push(id);
  const visible = (raw.visible ?? base.visible).filter((id, index, all) => known.has(id) && all.indexOf(id) === index);
  const pinned = (raw.pinned ?? []).filter((id) => known.has(id));
  for (const id of pinned) if (!visible.includes(id)) visible.push(id);
  return { order, visible, pinned };
};

/** The fields the panel shows: pinned ones first, then the visible ones in the saved order. */
export const orderedVisibleFields = (defs: FlexiFieldDef[], layout: FlexiLayout): FlexiFieldDef[] => {
  const byId = new Map(defs.map((def) => [def.id, def] as const));
  const ids = [...layout.order.filter((id) => layout.pinned.includes(id)), ...layout.order.filter((id) => !layout.pinned.includes(id))];
  return ids.filter((id) => layout.visible.includes(id)).map((id) => byId.get(id)).filter((def): def is FlexiFieldDef => !!def);
};

export const moveField = (layout: FlexiLayout, id: string, direction: -1 | 1): FlexiLayout => {
  const index = layout.order.indexOf(id);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= layout.order.length) return layout;
  const order = [...layout.order];
  [order[index], order[target]] = [order[target], order[index]];
  return { ...layout, order };
};

export const togglePinned = (layout: FlexiLayout, id: string): FlexiLayout => {
  const pinned = layout.pinned.includes(id) ? layout.pinned.filter((entry) => entry !== id) : [...layout.pinned, id];
  const visible = layout.visible.includes(id) ? layout.visible : [...layout.visible, id];
  return { ...layout, pinned, visible };
};

export const toggleVisible = (layout: FlexiLayout, id: string): FlexiLayout => {
  if (layout.pinned.includes(id)) return layout;
  const visible = layout.visible.includes(id) ? layout.visible.filter((entry) => entry !== id) : [...layout.visible, id];
  return { ...layout, visible };
};

const MAX_VIEWS = 30;

/** A stored preference document made safe: the right shape, known fields only, bounded size. */
export const sanitizePreferences = (defs: FlexiFieldDef[], raw: unknown): FlexiPreferences => {
  if (!raw || typeof raw !== "object") return EMPTY_PREFERENCES;
  const source = raw as Partial<FlexiPreferences>;
  const views = (Array.isArray(source.views) ? source.views : [])
    .filter((view): view is FlexiView => !!view && typeof view.id === "string" && typeof view.name === "string" && typeof view.values === "object" && view.values !== null)
    .slice(0, MAX_VIEWS)
    .map((view) => ({
      id: view.id,
      name: view.name.slice(0, 60),
      values: compactValues(defs, view.values),
      layout: view.layout ? normalizeLayout(defs, view.layout) : undefined,
      extra: view.extra && typeof view.extra === "object" ? view.extra : undefined,
    }));
  return {
    v: 1,
    layout: source.layout ? normalizeLayout(defs, source.layout) : null,
    views,
    defaultViewId: typeof source.defaultViewId === "string" ? source.defaultViewId : null,
  };
};
