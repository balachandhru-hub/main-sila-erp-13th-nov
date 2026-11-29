import React, { useEffect, useMemo, useRef, useState } from "react";
import { Building2, ChevronDown, ChevronRight, Search, Store, Utensils } from "lucide-react";
import {
  propertyState,
  rootState,
  selectionSummary,
  toggleLeaf,
  toggleProperty,
  toggleRoot,
  type SilaPropertyNode,
  type SilaTreeState,
} from "./silaLocationTree";

interface SilaLocationTreePickerProps {
  tree: SilaPropertyNode[];
  /** The applied selection of stock-holding location ids. */
  selected: ReadonlySet<string>;
  onApply: (selected: Set<string>) => void;
}

interface TriCheckboxProps {
  state: SilaTreeState;
  label: string;
  onChange: () => void;
}

const TriCheckbox: React.FC<TriCheckboxProps> = ({ state, label, onChange }) => {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = state === "some";
  }, [state]);
  return <input ref={ref} type="checkbox" aria-label={label} checked={state === "all"} onChange={onChange} />;
};

/** Registered properties > property > stores and outlets, with a checkbox on every level. */
const SilaLocationTreePicker: React.FC<SilaLocationTreePickerProps> = ({ tree, selected, onApply }) => {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Set<string>>(() => new Set(selected));
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [term, setTerm] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) setDraft(new Set(selected));
  }, [selected, open]);

  useEffect(() => {
    if (!open) return undefined;
    const close = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  const needle = term.trim().toLowerCase();
  const visible = useMemo(
    () =>
      tree
        .map((node) => ({
          node,
          leaves: needle
            ? node.leaves.filter((leaf) => `${leaf.locationCode} ${leaf.locationName} ${node.propertyName}`.toLowerCase().includes(needle))
            : node.leaves,
        }))
        .filter((item) => !needle || item.leaves.length > 0),
    [tree, needle],
  );

  const chosenCount = tree.reduce((sum, node) => sum + node.leaves.filter((leaf) => draft.has(leaf.id)).length, 0);
  const summary = selectionSummary(tree, selected);

  const apply = () => {
    onApply(new Set(draft));
    setOpen(false);
  };

  return (
    <div className="lic-tree" ref={rootRef} data-testid="location-tree-picker">
      <button
        type="button"
        className="lic-outlet lic-tree__trigger"
        aria-haspopup="dialog"
        aria-expanded={open}
        title={summary}
        onClick={() => setOpen((current) => !current)}
      >
        <span className="lic-dot" aria-hidden />
        <span className="lic-tree__summary">{summary}</span>
        <ChevronDown size={14} aria-hidden />
      </button>
      {open && (
        <div className="lic-tree__panel" role="dialog" aria-label="Select locations">
          <label className="lic-tree__search">
            <Search size={14} aria-hidden />
            <input
              type="search"
              placeholder="Search property, store or outlet"
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              aria-label="Search locations"
            />
          </label>
          <div className="lic-tree__body">
            <label className="lic-tree__row lic-tree__row--root">
              <TriCheckbox state={rootState(tree, draft)} label="All registered properties" onChange={() => setDraft(toggleRoot(tree, draft))} />
              <strong>Registered properties</strong>
              <span className="lic-tree__count">{tree.length}</span>
            </label>
            {visible.map(({ node, leaves }) => {
              const isOpen = needle ? true : !collapsed.has(node.propertyId);
              const picked = node.leaves.filter((leaf) => draft.has(leaf.id)).length;
              return (
                <div key={node.propertyId} className="lic-tree__group">
                  <div className="lic-tree__row lic-tree__row--property">
                    <button
                      type="button"
                      className="lic-tree__fold"
                      aria-label={`${isOpen ? "Collapse" : "Expand"} ${node.propertyName}`}
                      aria-expanded={isOpen}
                      onClick={() =>
                        setCollapsed((current) => {
                          const next = new Set(current);
                          if (next.has(node.propertyId)) next.delete(node.propertyId);
                          else next.add(node.propertyId);
                          return next;
                        })
                      }
                    >
                      {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    </button>
                    <label className="lic-tree__label">
                      <TriCheckbox
                        state={propertyState(node, draft)}
                        label={node.propertyName}
                        onChange={() => setDraft(toggleProperty(node, draft))}
                      />
                      <Building2 size={14} aria-hidden />
                      <span>{node.propertyName}</span>
                      <span className="lic-tree__count">{picked}/{node.leaves.length}</span>
                    </label>
                  </div>
                  {isOpen && (
                    <ul className="lic-tree__leaves">
                      {leaves.map((leaf) => (
                        <li key={leaf.id}>
                          <label className="lic-tree__row lic-tree__row--leaf">
                            <input
                              type="checkbox"
                              aria-label={`${leaf.locationName} (${leaf.locationCode})`}
                              checked={draft.has(leaf.id)}
                              onChange={() => setDraft(toggleLeaf(draft, leaf.id))}
                            />
                            {leaf.locationType === "STORE" ? <Store size={14} aria-hidden /> : <Utensils size={14} aria-hidden />}
                            <span className="lic-tree__name">{leaf.locationName}</span>
                            <span className="lic-tree__code">{leaf.locationCode}</span>
                            <span className={`lic-tree__type lic-tree__type--${leaf.locationType === "STORE" ? "store" : "outlet"}`}>
                              {leaf.locationType === "STORE" ? "Store" : "Outlet"}
                            </span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
            {visible.length === 0 && <p className="lic-tree__empty">No matching location.</p>}
          </div>
          <div className="lic-tree__foot">
            <span>{chosenCount} selected</span>
            <button type="button" className="lic-btn lic-btn--ghost" onClick={() => setOpen(false)}>Cancel</button>
            <button type="button" className="lic-btn lic-btn--primary" disabled={chosenCount === 0} onClick={apply}>Apply</button>
          </div>
        </div>
      )}
    </div>
  );
};

export default SilaLocationTreePicker;
