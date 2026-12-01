import React, { useEffect, useRef, useState } from "react";
import { Bookmark, ChevronDown, Pencil, Save, Star, Trash2 } from "lucide-react";
import type { FlexiView } from "./flexiFilterTypes";

interface FlexiSavedViewsProps {
  builtIn: FlexiView[];
  personal: FlexiView[];
  activeId: string | null;
  defaultId: string | null;
  /** The panel differs from the active view. */
  dirty: boolean;
  onSelect: (view: FlexiView) => void;
  onSaveNew: (name: string) => void;
  onUpdate: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
  onSetDefault: (id: string | null) => void;
}

type Naming = { mode: "new" } | { mode: "rename"; id: string } | null;

/** Saved Views: standard views and the user's personal ones, with Save, Save As, Rename, Update, Set Default and Delete. */
const FlexiSavedViews: React.FC<FlexiSavedViewsProps> = ({
  builtIn, personal, activeId, defaultId, dirty, onSelect, onSaveNew, onUpdate, onRename, onDelete, onSetDefault,
}) => {
  const [open, setOpen] = useState(false);
  const [naming, setNaming] = useState<Naming>(null);
  const [name, setName] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const active = [...builtIn, ...personal].find((view) => view.id === activeId);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const submit = () => {
    const value = name.trim();
    if (!value || !naming) return;
    if (naming.mode === "new") onSaveNew(value);
    else onRename(naming.id, value);
    setNaming(null);
    setName("");
  };

  const row = (view: FlexiView, own: boolean) => (
    <li key={view.id} className={view.id === activeId ? "is-active" : ""}>
      <button type="button" className="flexi-views__pick" onClick={() => { onSelect(view); setOpen(false); }}>
        {view.name}
        {defaultId === view.id && <Star size={12} aria-label="Default view" />}
      </button>
      {own && (
        <span className="flexi-views__tools">
          <button type="button" className="flexi-iconbtn" title="Update with the current filters" aria-label={`Update ${view.name}`} onClick={() => onUpdate(view.id)}><Save size={13} aria-hidden /></button>
          <button type="button" className="flexi-iconbtn" title="Rename" aria-label={`Rename ${view.name}`} onClick={() => { setNaming({ mode: "rename", id: view.id }); setName(view.name); }}><Pencil size={13} aria-hidden /></button>
          <button type="button" className={`flexi-iconbtn${defaultId === view.id ? " is-on" : ""}`} aria-pressed={defaultId === view.id} title="Set as default" aria-label={`Set ${view.name} as default`} onClick={() => onSetDefault(defaultId === view.id ? null : view.id)}><Star size={13} aria-hidden /></button>
          <button type="button" className="flexi-iconbtn" title="Delete" aria-label={`Delete ${view.name}`} onClick={() => onDelete(view.id)}><Trash2 size={13} aria-hidden /></button>
        </span>
      )}
    </li>
  );

  return (
    <div className="flexi-views" ref={rootRef}>
      <button type="button" className="flexi-btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((current) => !current)}>
        <Bookmark size={14} aria-hidden />
        <span className="flexi-views__current">{active ? `${active.name}${dirty ? " *" : ""}` : "Saved Views"}</span>
        <ChevronDown size={14} aria-hidden />
      </button>
      {open && (
        <div className="flexi-views__menu" role="menu" onKeyDown={(event) => event.key === "Escape" && setOpen(false)}>
          <p className="flexi-views__title">Standard views</p>
          <ul>{builtIn.map((view) => row(view, false))}</ul>
          <p className="flexi-views__title">My views</p>
          <ul>
            {personal.map((view) => row(view, true))}
            {personal.length === 0 && <li className="flexi-views__empty">No personal views yet.</li>}
          </ul>
          {naming ? (
            <form className="flexi-views__name" onSubmit={(event) => { event.preventDefault(); submit(); }}>
              <input autoFocus value={name} maxLength={60} placeholder="View name" aria-label="View name" onChange={(event) => setName(event.target.value)} />
              <button type="submit" className="flexi-btn flexi-btn--primary" disabled={!name.trim()}>{naming.mode === "new" ? "Save" : "Rename"}</button>
              <button type="button" className="flexi-btn" onClick={() => setNaming(null)}>Cancel</button>
            </form>
          ) : (
            <button type="button" className="flexi-views__save" onClick={() => { setNaming({ mode: "new" }); setName(""); }}>
              <Save size={14} aria-hidden /> Save current as new view
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default FlexiSavedViews;
