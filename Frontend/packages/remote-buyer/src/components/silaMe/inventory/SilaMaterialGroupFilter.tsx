import React, { useState } from "react";
import { Search, X } from "lucide-react";
import { toastService } from "@vosox/shared-ui";
import { updateMaterialGroupDescriptions, type SilaMaterialFacetValue } from "../../../api/silaMe/silaInventoryApi";

export const selectedGroups = (value: string): string[] => value.split(",").map((entry) => entry.trim()).filter(Boolean);

/** Names the material groups (Beer, Whisky, Appetizer...); the names become the group filter labels. */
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

export default GroupNamingDialog;
