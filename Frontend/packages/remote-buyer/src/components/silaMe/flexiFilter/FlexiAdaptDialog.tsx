import React, { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowDown, ArrowUp, Pin, PinOff, Search, X } from "lucide-react";
import { defaultLayout, moveField, toggleVisible, togglePinned, type FlexiFieldDef, type FlexiLayout } from "./flexiFilterTypes";

interface FlexiAdaptDialogProps {
  defs: FlexiFieldDef[];
  layout: FlexiLayout;
  onClose: () => void;
  onSave: (layout: FlexiLayout) => void;
}

/** Adapt Filters: choose which fields the panel shows, in which order, and which ones stay pinned first. */
const FlexiAdaptDialog: React.FC<FlexiAdaptDialogProps> = ({ defs, layout, onClose, onSave }) => {
  const [draft, setDraft] = useState<FlexiLayout>(layout);
  const [search, setSearch] = useState("");
  const byId = useMemo(() => new Map(defs.map((def) => [def.id, def] as const)), [defs]);
  const text = search.trim().toLowerCase();
  const rows = draft.order.map((id) => byId.get(id)).filter((def): def is FlexiFieldDef => !!def && (!text || def.label.toLowerCase().includes(text)));

  return createPortal(
    <div className="flexi-modal" role="presentation" onMouseDown={onClose}>
      <div
        className="flexi-modal__card"
        role="dialog"
        aria-modal="true"
        aria-label="Adapt Filters"
        onMouseDown={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.stopPropagation();
            onClose();
          }
        }}
      >
        <header>
          <div>
            <h3>Adapt Filters</h3>
            <p>Choose the fields to show, their order, and pin the ones you always need. Saved for you only.</p>
          </div>
          <button type="button" className="flexi-iconbtn" aria-label="Close" onClick={onClose}><X size={16} aria-hidden /></button>
        </header>
        <label className="flexi-pop__search">
          <Search size={14} aria-hidden />
          <input type="search" autoFocus value={search} placeholder="Search fields" aria-label="Search fields" onChange={(event) => setSearch(event.target.value)} />
        </label>
        <ul className="flexi-adapt">
          {rows.map((def) => {
            const pinned = draft.pinned.includes(def.id);
            const visible = draft.visible.includes(def.id);
            const index = draft.order.indexOf(def.id);
            return (
              <li key={def.id}>
                <label>
                  <input type="checkbox" checked={visible} disabled={pinned} onChange={() => setDraft(toggleVisible(draft, def.id))} />
                  <span>
                    <strong>{def.label}</strong>
                    {def.help && <small>{def.help}</small>}
                  </span>
                </label>
                <button type="button" className={`flexi-iconbtn${pinned ? " is-on" : ""}`} aria-pressed={pinned} aria-label={`${pinned ? "Unpin" : "Pin"} ${def.label}`}
                  title={pinned ? "Unpin" : "Pin first"} onClick={() => setDraft(togglePinned(draft, def.id))}>
                  {pinned ? <PinOff size={14} aria-hidden /> : <Pin size={14} aria-hidden />}
                </button>
                <button type="button" className="flexi-iconbtn" aria-label={`Move ${def.label} up`} disabled={index === 0} onClick={() => setDraft(moveField(draft, def.id, -1))}>
                  <ArrowUp size={14} aria-hidden />
                </button>
                <button type="button" className="flexi-iconbtn" aria-label={`Move ${def.label} down`} disabled={index === draft.order.length - 1} onClick={() => setDraft(moveField(draft, def.id, 1))}>
                  <ArrowDown size={14} aria-hidden />
                </button>
              </li>
            );
          })}
          {rows.length === 0 && <li className="flexi-adapt__empty">No field matches.</li>}
        </ul>
        <footer>
          <button type="button" className="flexi-btn" onClick={() => setDraft(defaultLayout(defs))}>Restore defaults</button>
          <span />
          <button type="button" className="flexi-btn" onClick={onClose}>Cancel</button>
          <button type="button" className="flexi-btn flexi-btn--primary" onClick={() => onSave(draft)}>Save</button>
        </footer>
      </div>
    </div>,
    document.body,
  );
};

export default FlexiAdaptDialog;
