import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Filter, Sparkles, X } from "lucide-react";
import FlexiAdaptDialog from "./FlexiAdaptDialog";
import FlexiFieldControl from "./FlexiFieldControl";
import FlexiSavedViews from "./FlexiSavedViews";
import type { FlexiLookupLoader } from "./FlexiMultiSelect";
import {
  buildChips,
  compactValues,
  normalizeLayout,
  orderedVisibleFields,
  sameValues,
  type FlexiFieldDef,
  type FlexiLayout,
  type FlexiPreferences,
  type FlexiSmartResult,
  type FlexiValues,
  type FlexiView,
} from "./flexiFilterTypes";
import "./SilaFlexiFilter.css";

interface SilaFlexiFilterProps {
  id: string;
  fields: FlexiFieldDef[];
  applied: FlexiValues;
  onApply: (values: FlexiValues) => void;
  open: boolean;
  onClose: () => void;
  loadLookup: (fieldId: string) => FlexiLookupLoader;
  /** The real number of results of the draft filters, for "Apply Filters (n)". */
  countMatches?: (values: FlexiValues, signal: AbortSignal) => Promise<number>;
  prefs: FlexiPreferences;
  onPrefsChange: (next: FlexiPreferences) => void;
  builtInViews: FlexiView[];
  activeViewId: string | null;
  onActiveView: (id: string | null) => void;
  /** Called with a chosen saved view; the screen applies its values and its own extra state (view mode...). */
  onSelectView: (view: FlexiView) => void;
  captureExtra?: () => Record<string, unknown>;
  smartFilter?: (text: string) => Promise<FlexiSmartResult>;
  /** Extra controls of a field's dropdown, such as naming material groups. */
  fieldActions?: Record<string, React.ReactNode>;
  can?: (permission: string) => boolean;
}

const newId = () => `view-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

const validate = (defs: FlexiFieldDef[], values: FlexiValues): string[] => {
  const problems: string[] = [];
  for (const def of defs) {
    const value = values[def.id];
    if (!value) continue;
    if (def.kind === "number") {
      const min = value.min?.trim();
      const max = value.max?.trim();
      if ((min && Number.isNaN(Number(min))) || (max && Number.isNaN(Number(max)))) problems.push(`${def.label} must be a number.`);
      else if (min && max && Number(min) > Number(max)) problems.push(`${def.label}: the minimum is higher than the maximum.`);
    }
    if (def.kind === "date" && value.from && value.to && value.from > value.to) problems.push(`${def.label}: the start date is after the end date.`);
  }
  return problems;
};

/**
 * Reusable enterprise filter panel. It opens below the toolbar as a compact grid of the user's chosen fields, keeps a draft that
 * is only applied with "Apply Filters", previews the real result count, and offers Adapt Filters, Saved Views and a Smart Filter.
 */
const SilaFlexiFilter: React.FC<SilaFlexiFilterProps> = ({
  id, fields, applied, onApply, open, onClose, loadLookup, countMatches, prefs, onPrefsChange, builtInViews, activeViewId, onActiveView,
  onSelectView, captureExtra, smartFilter, fieldActions, can,
}) => {
  const allowed = useMemo(() => fields.filter((def) => !def.permission || !can || can(def.permission)), [fields, can]);
  const layout = useMemo<FlexiLayout>(() => normalizeLayout(allowed, prefs.layout), [allowed, prefs.layout]);
  const shown = useMemo(() => orderedVisibleFields(allowed, layout), [allowed, layout]);
  const [draft, setDraft] = useState<FlexiValues>(applied);
  const [preview, setPreview] = useState<number | null>(null);
  const [adapting, setAdapting] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);
  const [saveName, setSaveName] = useState<string | null>(null);
  const [smartOpen, setSmartOpen] = useState(false);
  const [smartText, setSmartText] = useState("");
  const [smartBusy, setSmartBusy] = useState(false);
  const [smartResult, setSmartResult] = useState<FlexiSmartResult | null>(null);
  const [smartError, setSmartError] = useState<string | null>(null);
  const panelRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (open) {
      setDraft(applied);
      setProblems([]);
    }
  }, [open, applied]);

  useEffect(() => {
    if (!open || !countMatches) return;
    const controller = new AbortController();
    setPreview(null);
    const timer = window.setTimeout(async () => {
      try {
        const total = await countMatches(compactValues(allowed, draft), controller.signal);
        if (!controller.signal.aborted) setPreview(total);
      } catch {
        if (!controller.signal.aborted) setPreview(null);
      }
    }, 400);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [open, draft, countMatches, allowed]);

  useEffect(() => {
    if (open) panelRef.current?.querySelector<HTMLElement>("button.flexi-trigger, input, select")?.focus();
  }, [open]);

  const setField = useCallback((fieldId: string, value: FlexiValues[string] | undefined) => {
    setDraft((current) => {
      const next = { ...current };
      if (value === undefined) delete next[fieldId];
      else next[fieldId] = value;
      return next;
    });
  }, []);

  const apply = () => {
    const clean = compactValues(allowed, draft);
    const found = validate(allowed, clean);
    setProblems(found);
    if (found.length > 0) return;
    onApply(clean);
    onClose();
  };

  const personal = prefs.views;
  const activeView = [...builtInViews, ...personal].find((view) => view.id === activeViewId);
  const dirty = !!activeView && !sameValues(allowed, activeView.values, draft);

  const buildView = (name: string, viewId: string): FlexiView => ({
    id: viewId,
    name,
    values: compactValues(allowed, draft),
    layout,
    extra: captureExtra?.(),
  });

  const saveNew = (name: string) => {
    const view = buildView(name, newId());
    onPrefsChange({ ...prefs, views: [...personal, view] });
    onActiveView(view.id);
  };

  const interpret = async () => {
    if (!smartFilter || !smartText.trim()) return;
    setSmartBusy(true);
    setSmartError(null);
    try {
      setSmartResult(await smartFilter(smartText));
    } catch (err: unknown) {
      setSmartResult(null);
      setSmartError(err instanceof Error ? err.message : "Could not understand that request.");
    } finally {
      setSmartBusy(false);
    }
  };

  const smartChips = useMemo(() => (smartResult ? buildChips(allowed, smartResult.values) : []), [smartResult, allowed]);

  if (!open) return null;

  const applyLabel = preview === null ? "Apply Filters" : `Apply Filters (${preview.toLocaleString()})`;

  return (
    <>
      <div className="flexi-backdrop" role="presentation" onClick={onClose} />
      <section
        ref={panelRef}
        id={id}
        className="flexi-panel"
        aria-label="Flexi Filter"
        onKeyDown={(event) => {
          if (event.key === "Escape") onClose();
        }}
      >
        <header className="flexi-panel__head">
          <h2><Filter size={15} aria-hidden /> Flexi Filter</h2>
          <div className="flexi-panel__tools">
            <FlexiSavedViews
              builtIn={builtInViews}
              personal={personal}
              activeId={activeViewId}
              defaultId={prefs.defaultViewId}
              dirty={dirty}
              onSelect={(view) => { onActiveView(view.id); onSelectView(view); }}
              onSaveNew={saveNew}
              onUpdate={(viewId) => onPrefsChange({ ...prefs, views: personal.map((view) => (view.id === viewId ? buildView(view.name, viewId) : view)) })}
              onRename={(viewId, name) => onPrefsChange({ ...prefs, views: personal.map((view) => (view.id === viewId ? { ...view, name } : view)) })}
              onDelete={(viewId) => {
                onPrefsChange({ ...prefs, views: personal.filter((view) => view.id !== viewId), defaultViewId: prefs.defaultViewId === viewId ? null : prefs.defaultViewId });
                if (activeViewId === viewId) onActiveView(null);
              }}
              onSetDefault={(viewId) => onPrefsChange({ ...prefs, defaultViewId: viewId })}
            />
            {smartFilter && (
              <button type="button" className={`flexi-btn${smartOpen ? " is-on" : ""}`} aria-expanded={smartOpen} onClick={() => setSmartOpen((current) => !current)}>
                <Sparkles size={14} aria-hidden /> Smart Filter
              </button>
            )}
            <button type="button" className="flexi-iconbtn flexi-panel__close" aria-label="Close Flexi Filter" onClick={onClose}><X size={16} aria-hidden /></button>
          </div>
        </header>

        {smartFilter && smartOpen && (
          <div className="flexi-smart">
            <form onSubmit={(event) => { event.preventDefault(); void interpret(); }}>
              <input
                value={smartText}
                maxLength={300}
                placeholder='Describe what you need, e.g. "approved materials without a plant in company 1000"'
                aria-label="Smart Filter request"
                onChange={(event) => setSmartText(event.target.value)}
              />
              <button type="submit" className="flexi-btn flexi-btn--primary" disabled={smartBusy || !smartText.trim()}>{smartBusy ? "Reading..." : "Interpret"}</button>
            </form>
            {smartError && <p className="flexi-smart__note is-error" role="alert">{smartError}</p>}
            {smartResult && (
              <div className="flexi-smart__result" aria-live="polite">
                {smartChips.length > 0 ? (
                  <div className="flexi-applied__chips">
                    {smartChips.map((chip) => <span key={chip.key} className="flexi-chip"><span className="flexi-chip__text">{chip.text}</span></span>)}
                  </div>
                ) : (
                  <p className="flexi-smart__note">No supported filter found in that request.</p>
                )}
                {smartResult.notes.map((note) => <p key={note} className="flexi-smart__note">{note}</p>)}
                {smartChips.length > 0 && (
                  <button type="button" className="flexi-btn flexi-btn--primary" onClick={() => {
                    setDraft((current) => ({ ...current, ...smartResult.values }));
                    setSmartResult(null);
                    setSmartText("");
                  }}>
                    Add to filters
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        <div className="flexi-grid">
          {shown.map((def) => (
            <FlexiFieldControl
              key={def.id}
              def={def}
              value={draft[def.id]}
              disabled={!!def.dependsOn && !draft[def.dependsOn]}
              loadLookup={loadLookup}
              footerAction={fieldActions?.[def.id]}
              onChange={(value) => setField(def.id, value)}
            />
          ))}
          {shown.length === 0 && <p className="flexi-grid__empty">No fields are shown. Use Adapt Filters to choose some.</p>}
        </div>

        {problems.length > 0 && (
          <ul className="flexi-problems" role="alert">{problems.map((problem) => <li key={problem}>{problem}</li>)}</ul>
        )}

        <footer className="flexi-panel__foot">
          <div className="flexi-panel__foot-left">
            <button type="button" className="flexi-btn" onClick={() => setAdapting(true)}>Adapt Filters</button>
            {saveName === null ? (
              <button type="button" className="flexi-btn" onClick={() => setSaveName(activeView && !activeView.builtIn ? activeView.name : "")}>Save View</button>
            ) : (
              <form className="flexi-views__name" onSubmit={(event) => {
                event.preventDefault();
                const name = saveName.trim();
                if (!name) return;
                const existing = personal.find((view) => view.name.toLowerCase() === name.toLowerCase());
                if (existing) onPrefsChange({ ...prefs, views: personal.map((view) => (view.id === existing.id ? buildView(existing.name, existing.id) : view)) });
                else saveNew(name);
                if (existing) onActiveView(existing.id);
                setSaveName(null);
              }}>
                <input autoFocus value={saveName} maxLength={60} placeholder="View name" aria-label="View name" onChange={(event) => setSaveName(event.target.value)} />
                <button type="submit" className="flexi-btn flexi-btn--primary" disabled={!saveName.trim()}>Save</button>
                <button type="button" className="flexi-btn" onClick={() => setSaveName(null)}>Cancel</button>
              </form>
            )}
          </div>
          <div className="flexi-panel__foot-right">
            <button type="button" className="flexi-btn" onClick={() => { setDraft({}); setProblems([]); }}>Reset</button>
            <button type="button" className="flexi-btn" onClick={onClose}>Cancel</button>
            <button type="button" className="flexi-btn flexi-btn--primary" onClick={apply}>{applyLabel}</button>
          </div>
        </footer>
      </section>

      {adapting && (
        <FlexiAdaptDialog
          defs={allowed}
          layout={layout}
          onClose={() => setAdapting(false)}
          onSave={(next) => {
            onPrefsChange({ ...prefs, layout: next });
            setAdapting(false);
          }}
        />
      )}
    </>
  );
};

export default SilaFlexiFilter;
