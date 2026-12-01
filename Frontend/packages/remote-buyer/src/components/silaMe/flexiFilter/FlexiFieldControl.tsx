import React from "react";
import FlexiMultiSelect, { type FlexiLookupLoader } from "./FlexiMultiSelect";
import {
  ALL_TEXT_OPS,
  DATE_PRESET_LABELS,
  TEXT_OP_LABELS,
  datePresetRange,
  type FlexiDatePreset,
  type FlexiFieldDef,
  type FlexiTextOp,
  type FlexiValue,
} from "./flexiFilterTypes";

interface FlexiFieldControlProps {
  def: FlexiFieldDef;
  value: FlexiValue | undefined;
  onChange: (value: FlexiValue | undefined) => void;
  loadLookup: (fieldId: string) => FlexiLookupLoader;
  disabled?: boolean;
  footerAction?: React.ReactNode;
}

/** One field of the Flexi Filter panel: the control that fits the field kind, with its operator where the field has one. */
const FlexiFieldControl: React.FC<FlexiFieldControlProps> = ({ def, value, onChange, loadLookup, disabled, footerAction }) => {
  const inputId = `flexi-${def.id}`;
  const current: FlexiValue = value ?? {};

  const label = (
    <label className="flexi-field__label" htmlFor={inputId}>
      {def.label}
    </label>
  );

  if (def.kind === "lookup") {
    const excluded = current.op === "notIn";
    return (
      <div className="flexi-field">
        <div className="flexi-field__head">
          {label}
          {def.excludable && (
            <label className="flexi-field__not" title={`Match everything except the selected ${def.label.toLowerCase()} values`}>
              <input
                type="checkbox"
                checked={excluded}
                disabled={disabled}
                onChange={(event) => onChange({ ...current, op: event.target.checked ? "notIn" : "in" })}
              />
              Exclude
            </label>
          )}
        </div>
        <FlexiMultiSelect
          id={inputId}
          label={def.label}
          values={current.values ?? []}
          labels={current.labels ?? {}}
          load={loadLookup(def.id)}
          cacheKey={def.id}
          multiple={def.multiple !== false}
          placeholder={def.placeholder ?? "Select"}
          disabled={disabled}
          excluded={excluded}
          noun={def.label.toLowerCase()}
          footerAction={footerAction}
          onChange={(values, labels) => onChange(values.length === 0 ? undefined : { ...current, values, labels })}
        />
      </div>
    );
  }

  if (def.kind === "enum") {
    return (
      <div className="flexi-field">
        {label}
        <select
          id={inputId}
          className="flexi-select"
          value={current.values?.[0] ?? ""}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value ? { values: [event.target.value] } : undefined)}
        >
          <option value="">{def.placeholder ?? "Any"}</option>
          {(def.options ?? []).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </div>
    );
  }

  if (def.kind === "text") {
    const op = (current.op as FlexiTextOp | undefined) ?? "contains";
    const noText = op === "isEmpty" || op === "isNotEmpty";
    return (
      <div className="flexi-field">
        {label}
        <div className="flexi-field__row">
          <select
            className="flexi-select flexi-select--op"
            aria-label={`${def.label} operator`}
            value={op}
            disabled={disabled}
            onChange={(event) => onChange({ ...current, op: event.target.value })}
          >
            {(def.textOps ?? ALL_TEXT_OPS).map((entry) => <option key={entry} value={entry}>{TEXT_OP_LABELS[entry]}</option>)}
          </select>
          <input
            id={inputId}
            className="flexi-input"
            value={noText ? "" : current.text ?? ""}
            placeholder={noText ? "" : def.placeholder ?? "Type to filter"}
            maxLength={200}
            disabled={disabled || noText}
            onChange={(event) => onChange({ ...current, op, text: event.target.value })}
          />
        </div>
      </div>
    );
  }

  if (def.kind === "number") {
    return (
      <div className="flexi-field">
        {label}
        <div className="flexi-field__row">
          <input
            id={inputId}
            className="flexi-input"
            type="number"
            inputMode="decimal"
            min={0}
            placeholder="Min"
            aria-label={`${def.label} minimum`}
            value={current.min ?? ""}
            disabled={disabled}
            onChange={(event) => onChange({ ...current, min: event.target.value })}
          />
          <input
            className="flexi-input"
            type="number"
            inputMode="decimal"
            min={0}
            placeholder="Max"
            aria-label={`${def.label} maximum`}
            value={current.max ?? ""}
            disabled={disabled}
            onChange={(event) => onChange({ ...current, max: event.target.value })}
          />
        </div>
      </div>
    );
  }

  if (def.kind === "date") {
    const preset = (current.op as FlexiDatePreset | undefined) ?? "";
    const setPreset = (next: FlexiDatePreset) => {
      if (next === "") return onChange(undefined);
      onChange({ op: next, ...(next === "custom" ? { from: current.from, to: current.to } : datePresetRange(next)) });
    };
    return (
      <div className="flexi-field">
        {label}
        <div className="flexi-field__row">
          <select id={inputId} className="flexi-select" aria-label={`${def.label} period`} value={preset} disabled={disabled} onChange={(event) => setPreset(event.target.value as FlexiDatePreset)}>
            <option value="">Any time</option>
            {(Object.keys(DATE_PRESET_LABELS) as Array<Exclude<FlexiDatePreset, "">>).map((key) => <option key={key} value={key}>{DATE_PRESET_LABELS[key]}</option>)}
          </select>
        </div>
        {preset === "custom" && (
          <div className="flexi-field__row">
            <input className="flexi-input" type="date" aria-label={`${def.label} from`} value={current.from ?? ""} max={current.to || undefined}
              onChange={(event) => onChange({ ...current, op: "custom", from: event.target.value })} />
            <input className="flexi-input" type="date" aria-label={`${def.label} to`} value={current.to ?? ""} min={current.from || undefined}
              onChange={(event) => onChange({ ...current, op: "custom", to: event.target.value })} />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flexi-field">
      {label}
      <select
        id={inputId}
        className="flexi-select"
        value={current.flag ? "yes" : "all"}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value === "yes" ? { flag: true } : undefined)}
      >
        <option value="all">All</option>
        <option value="yes">Yes</option>
      </select>
    </div>
  );
};

export default FlexiFieldControl;
