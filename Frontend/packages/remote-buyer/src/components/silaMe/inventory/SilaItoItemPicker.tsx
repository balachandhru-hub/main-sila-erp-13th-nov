import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, Plus, Search } from "lucide-react";
import { formatQty, searchLiveInventory, searchMaterials, type SilaLiveInventoryRow } from "../../../api/silaMe/silaInventoryApi";
import { buildPickList, pickItemFromRow, type ItoPickItem } from "./itoItemPicker";

interface SilaItoItemPickerProps {
  mode: "send" | "request";
  /** The outlet the transfer is raised at. */
  locationId: string;
  /** Items already loaded on Live Inventory. */
  rows: SilaLiveInventoryRow[];
  addedIds: ReadonlySet<string>;
  onPick: (item: ItoPickItem) => void;
}

const MIN_REMOTE = 2;
const VISIBLE = 40;

/** One search box for every product: type a code, name or scan a barcode, or browse the top stocked items. */
const SilaItoItemPicker: React.FC<SilaItoItemPickerProps> = ({ mode, locationId, rows, addedIds, onPick }) => {
  const [term, setTerm] = useState("");
  const [open, setOpen] = useState(false);
  const [remote, setRemote] = useState<ItoPickItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [active, setActive] = useState(0);
  const seq = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const loaded = useMemo(() => rows.map(pickItemFromRow), [rows]);

  useEffect(() => {
    const value = term.trim();
    if (value.length < MIN_REMOTE) {
      setRemote([]);
      setSearching(false);
      return undefined;
    }
    const mine = ++seq.current;
    setSearching(true);
    const timer = window.setTimeout(() => {
      const request =
        mode === "send"
          ? searchLiveInventory(value, locationId || null).then((found) => found.map(pickItemFromRow))
          : searchMaterials(value).then((found) =>
              found
                .filter((material) => material.isInventoryItem)
                .map<ItoPickItem>((material) => ({
                  materialId: material.id,
                  code: material.materialCode,
                  description: material.description,
                  uom: material.baseUom,
                  available: null,
                  barcode: material.barcode ?? null,
                })),
            );
      request
        .then((items) => mine === seq.current && setRemote(items))
        .catch(() => mine === seq.current && setRemote([]))
        .finally(() => mine === seq.current && setSearching(false));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [term, mode, locationId]);

  useEffect(() => {
    if (!open) return undefined;
    const close = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const list = useMemo(() => buildPickList(loaded, remote, term, mode), [loaded, remote, term, mode]);
  const shown = list.slice(0, VISIBLE);

  useEffect(() => setActive(0), [term, mode]);
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const pick = (item: ItoPickItem) => {
    if (addedIds.has(item.materialId)) return;
    onPick(item);
    setTerm("");
    inputRef.current?.focus();
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActive((current) => Math.min(shown.length - 1, current + 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((current) => Math.max(0, current - 1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const exact = shown.find((item) => item.code.toLowerCase() === term.trim().toLowerCase() || item.barcode === term.trim());
      const target = exact ?? shown[active];
      if (target) pick(target);
    } else if (event.key === "Escape" && open) {
      event.stopPropagation();
      setOpen(false);
    }
  };

  const heading = term.trim()
    ? `${list.length} match${list.length === 1 ? "" : "es"}`
    : mode === "send"
      ? "Top stocked at this outlet"
      : "Items on screen · type to search all materials";

  return (
    <div className="lic-pick" ref={rootRef} data-testid="ito-item-picker">
      <span className="lic-pick__label">{mode === "send" ? "Add items from this outlet" : "Add items to request"}</span>
      <div className={`lic-pick__box${open ? " is-open" : ""}`}>
        <Search size={15} aria-hidden />
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-expanded={open}
          aria-controls="ito-pick-list"
          aria-label="Search item to add"
          placeholder="Search by code, name or scan barcode"
          value={term}
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            setTerm(event.target.value);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
        />
        {searching && <span className="lic-pick__spin" aria-label="Searching" />}
      </div>
      {open && (
        <div className="lic-pick__panel">
          <div className="lic-pick__head">
            <span>{heading}</span>
            {addedIds.size > 0 && <span>{addedIds.size} added</span>}
          </div>
          {shown.length === 0 ? (
            <p className="lic-pick__empty">
              {searching
                ? "Searching…"
                : term.trim().length > 0 && term.trim().length < MIN_REMOTE
                  ? "Keep typing…"
                  : mode === "send"
                    ? "No item with available stock matches. Switch to Request to ask another outlet."
                    : "No material matches."}
            </p>
          ) : (
            <ul id="ito-pick-list" role="listbox" ref={listRef} className="lic-pick__list">
              {shown.map((item, index) => {
                const added = addedIds.has(item.materialId);
                const low = item.available != null && item.available > 0 && item.available <= 5;
                return (
                  <li key={item.materialId} role="option" aria-selected={index === active} data-index={index}>
                    <button
                      type="button"
                      className={`lic-pick__item${index === active ? " is-active" : ""}${added ? " is-added" : ""}`}
                      onMouseEnter={() => setActive(index)}
                      onClick={() => pick(item)}
                      disabled={added}
                    >
                      <span className="lic-pick__main">
                        <strong>{item.description}</strong>
                        <small className="lic-mono">{item.code}</small>
                      </span>
                      {item.available != null && (
                        <span className={`lic-pick__stock${low ? " is-low" : ""}`}>
                          {formatQty(item.available)} {item.uom}
                        </span>
                      )}
                      <span className="lic-pick__add" aria-hidden>
                        {added ? <Check size={14} /> : <Plus size={14} />}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {list.length > VISIBLE && <p className="lic-pick__more">Showing {VISIBLE} of {list.length}. Type more to narrow down.</p>}
        </div>
      )}
    </div>
  );
};

export default SilaItoItemPicker;
