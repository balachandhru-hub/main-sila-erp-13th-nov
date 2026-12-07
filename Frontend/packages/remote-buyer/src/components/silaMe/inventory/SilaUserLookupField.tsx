import React, { useEffect, useRef, useState } from "react";
import { searchLocationUsers, type SilaUserLookup } from "../../../api/silaMe/silaOrganizationApi";
import { userSummary } from "./silaOrganizationModel";

interface SilaUserLookupFieldProps {
  id: string;
  user: SilaUserLookup | null;
  disabled?: boolean;
  placeholder?: string;
  onSelect: (user: SilaUserLookup | null) => void;
}

/** Searches the User Master by id, name or email. A user is selected, never typed in. */
const SilaUserLookupField: React.FC<SilaUserLookupFieldProps> = ({ id, user, disabled, placeholder = "Search by name, email or user id", onSelect }) => {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SilaUserLookup[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    const handle = window.setTimeout(async () => {
      setLoading(true);
      try {
        const rows = await searchLocationUsers(query);
        if (!cancelled) setResults(rows);
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [query, open]);

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (box.current && !box.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  return (
    <div className="lic-lm-userpick" ref={box}>
      {user ? (
        <div className="lic-lm-inline">
          <input id={id} readOnly value={userSummary(user)} title={userSummary(user)} />
          {!disabled && <button type="button" className="lic-lm-link" onClick={() => onSelect(null)}>Clear</button>}
        </div>
      ) : (
        <input
          id={id}
          value={query}
          disabled={disabled}
          placeholder={placeholder}
          autoComplete="off"
          onFocus={() => setOpen(true)}
          onChange={(event) => { setQuery(event.target.value); setOpen(true); }}
        />
      )}
      {open && !user && !disabled && (
        <ul className="lic-lm-userpick__list" role="listbox" aria-label="Users">
          {loading && <li><small>Searching...</small></li>}
          {!loading && results.length === 0 && <li><small>No user found.</small></li>}
          {results.map((row) => (
            <li key={row.userId}>
              <button type="button" role="option" aria-selected={false} onClick={() => { onSelect(row); setOpen(false); setQuery(""); }}>
                <span>{row.name || row.userName}</span>
                <small>{row.email} · {row.userType === "MOBILE" ? "Mobile" : "Cloud"} user · {row.isActive ? "Active" : "Inactive"}{row.roleName ? ` · ${row.roleName}` : ""}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default SilaUserLookupField;
