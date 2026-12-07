import React, { useState } from "react";
import type { SilaOrganizationImpact } from "../../../api/silaMe/silaOrganizationApi";

interface AddLookupDialogProps {
  heading: string;
  label: string;
  existing: string[];
  onCancel: () => void;
  onSave: (name: string) => Promise<void>;
}

/** Adds a category or business unit. A name that exists already, in any case, is refused. */
export const AddLookupDialog: React.FC<AddLookupDialogProps> = ({ heading, label, existing, onCancel, onSave }) => {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    const value = name.trim();
    if (!value) return setError(`Enter the ${label.toLowerCase()} name.`);
    if (existing.some((entry) => entry.trim().toLowerCase() === value.toLowerCase())) return setError(`${label} "${value}" already exists.`);
    setSaving(true);
    try {
      await onSave(value);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not save.");
      setSaving(false);
    }
    return undefined;
  };

  return (
    <div className="lic-lm-modal" role="dialog" aria-modal="true" aria-label={heading}>
      <div className="lic-lm-modal__box">
        <h3>{heading}</h3>
        <div className="lic-lm-field">
          <label htmlFor="lm21-add-lookup">{label} name</label>
          <input id="lm21-add-lookup" autoFocus maxLength={80} value={name} onChange={(event) => { setName(event.target.value); setError(null); }} />
          {error && <small role="alert" style={{ color: "var(--lic-red)" }}>{error}</small>}
        </div>
        <div className="lic-lm-modal__actions">
          <button type="button" className="lic-btn lic-btn--ghost" onClick={onCancel} disabled={saving}>Cancel</button>
          <button type="button" className="lic-btn lic-btn--primary" onClick={submit} disabled={saving}>{saving ? "Saving..." : "Add"}</button>
        </div>
      </div>
    </div>
  );
};

interface ImpactDialogProps {
  heading: string;
  impact: SilaOrganizationImpact;
  confirmText: string;
  onCancel: () => void;
  onConfirm: () => void;
}

/** Shows what a change touches. A blocked change cannot be confirmed. */
export const ImpactDialog: React.FC<ImpactDialogProps> = ({ heading, impact, confirmText, onCancel, onConfirm }) => (
  <div className="lic-lm-modal" role="dialog" aria-modal="true" aria-label={heading}>
    <div className="lic-lm-modal__box">
      <h3>{heading}</h3>
      {impact.summary && <p className="lic-lm-sub">{impact.summary}</p>}
      <ul style={{ margin: 0, paddingLeft: 18, fontSize: "0.82rem" }}>
        {impact.items.map((item) => (
          <li key={item.area} style={{ color: item.blocking ? "var(--lic-red)" : undefined }}>
            <strong>{item.area}</strong>: {item.count} · {item.detail}
          </li>
        ))}
      </ul>
      {impact.blocked && <p className="lic-lm-note">This change is blocked. Resolve the items above first.</p>}
      <div className="lic-lm-modal__actions">
        <button type="button" className="lic-btn lic-btn--ghost" onClick={onCancel}>{impact.blocked ? "Close" : "Cancel"}</button>
        {!impact.blocked && <button type="button" className="lic-btn lic-btn--primary" onClick={onConfirm}>{confirmText}</button>}
      </div>
    </div>
  </div>
);
