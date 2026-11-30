import React, { useMemo, useState } from "react";
import { Pencil, Search, X } from "lucide-react";
import { toastService } from "@vosox/shared-ui";
import { updateMaterialGroupDescriptions, type SilaMaterialFacetValue } from "../../../api/silaMe/silaInventoryApi";

interface SilaMaterialGroupFilterProps {
  groups: SilaMaterialFacetValue[];
  /** Comma separated material group codes. */
  value: string;
  canName: boolean;
  onChange: (value: string) => void;
  onNamed: () => void;
}

const MAX_CHIPS = 18;

export const selectedGroups = (value: string): string[] => value.split(",").map((entry) => entry.trim()).filter(Boolean);

/** Flexible material group filter: pick one or several groups by their description (Beer, Whisky, Appetizer...). */
const SilaMaterialGroupFilter: React.FC<SilaMaterialGroupFilterProps> = ({ groups, value, canName, onChange, onNamed }) => {
  const [showAll, setShowAll] = useState(false);
  const [naming, setNaming] = useState(false);
  const selected = useMemo(() => new Set(selectedGroups(value)), [value]);
  const described = useMemo(() => groups.filter((group) => !!group.description), [groups]);
  const shown = showAll ? groups : described.slice(0, MAX_CHIPS);

  const toggle = (code: string) => {
    const next = new Set(selected);
    if (next.has(code)) next.delete(code);
    else next.add(code);
    onChange(Array.from(next).join(","));
  };

  return (
    <div className="lic-mm-groups" data-testid="material-group-filter">
      <div className="lic-mm-groups__head">
        <span className="lic-mm-pricefilter__label">Material group</span>
        {canName && (
          <button type="button" className="lic-link" onClick={() => setNaming(true)}>
            <Pencil size={12} /> Name groups
          </button>
        )}
      </div>
      <div className="lic-chips" role="group" aria-label="Material group">
        <button type="button" className={`lic-chip${selected.size === 0 ? " is-on" : ""}`} aria-pressed={selected.size === 0} onClick={() => onChange("")}>
          All groups
        </button>
        {shown.map((group) => (
          <button
            key={group.value}
            type="button"
            className={`lic-chip${selected.has(group.value) ? " is-on" : ""}`}
            aria-pressed={selected.has(group.value)}
            title={`${group.value}${group.sample ? ` · e.g. ${group.sample}` : ""}`}
            onClick={() => toggle(group.value)}
          >
            {group.description || group.value} <small>{group.count.toLocaleString()}</small>
          </button>
        ))}
        {Array.from(selected)
          .filter((code) => !shown.some((group) => group.value === code))
          .map((code) => (
            <button key={code} type="button" className="lic-chip is-on" onClick={() => toggle(code)}>{code}</button>
          ))}
        {groups.length > shown.length || showAll ? (
          <button type="button" className="lic-chip lic-chip--reset" onClick={() => setShowAll((current) => !current)}>
            {showAll ? "Described only" : `All ${groups.length} groups`}
          </button>
        ) : null}
      </div>
      {naming && <GroupNamingDialog groups={groups} onClose={() => setNaming(false)} onSaved={() => { setNaming(false); onNamed(); }} />}
    </div>
  );
};

const GroupNamingDialog: React.FC<{ groups: SilaMaterialFacetValue[]; onClose: () => void; onSaved: () => void }> = ({ groups, onClose, onSaved }) => {
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const rows = groups.filter((group) => {
    const text = search.trim().toLowerCase();
    return !text || `${group.value} ${group.description ?? ""} ${group.sample ?? ""}`.toLowerCase().includes(text);
  });
  const changed = Object.entries(draft).filter(([code, text]) => (groups.find((group) => group.value === code)?.description ?? "") !== text.trim());

  const save = async () => {
    setBusy(true);
    try {
      await updateMaterialGroupDescriptions(changed.map(([group, description]) => ({ group, description: description.trim() })));
      toastService.success("Material group names saved.");
      onSaved();
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Could not save the names.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="lic-modal-backdrop" role="presentation" onClick={onClose}>
      <div className="lic-modal lic-modal--groups" role="dialog" aria-modal="true" aria-label="Name material groups" onClick={(event) => event.stopPropagation()}>
        <header className="lic-modal__head">
          <div>
            <h2>Name the material groups</h2>
            <p>The name (Beer, Whisky, Appetizer...) is kept on every material of the group and becomes a filter chip.</p>
          </div>
          <button type="button" className="lic-icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </header>
        <label className="lic-mm-search">
          <Search size={15} aria-hidden />
          <input value={search} placeholder="Find a group or an item" onChange={(event) => setSearch(event.target.value)} />
        </label>
        <ul className="lic-groups-list">
          {rows.slice(0, 200).map((group) => (
            <li key={group.value}>
              <span className="lic-groups-list__id">
                <strong className="lic-mono">{group.value}</strong>
                <small>{group.count.toLocaleString()} materials{group.sample ? ` · e.g. ${group.sample}` : ""}</small>
              </span>
              <input
                value={draft[group.value] ?? group.description ?? ""}
                maxLength={100}
                placeholder="Group name"
                aria-label={`Name of group ${group.value}`}
                onChange={(event) => setDraft((current) => ({ ...current, [group.value]: event.target.value }))}
              />
            </li>
          ))}
        </ul>
        <footer className="lic-modal__foot">
          <button type="button" className="lic-btn lic-btn--ghost" onClick={onClose}>Cancel</button>
          <button type="button" className="lic-btn lic-btn--primary" disabled={busy || changed.length === 0} onClick={save}>
            {busy ? "Saving…" : `Save ${changed.length || ""} name${changed.length === 1 ? "" : "s"}`}
          </button>
        </footer>
      </div>
    </div>
  );
};

export default SilaMaterialGroupFilter;
