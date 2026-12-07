import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search, X } from "lucide-react";
import type { FlexiOption } from "./flexiFilterTypes";

export type FlexiLookupLoader = (search: string, index: number, limit: number, signal: AbortSignal) => Promise<{ items: FlexiOption[]; total: number }>;

const PAGE = 50;
const ROW_HEIGHT = 36;
const LIST_MAX = 280;
const OVERSCAN = 4;
const SELECT_ALL_CAP = 500;
const CACHE_TTL_MS = 60_000;

const cache = new Map<string, { at: number; value: { items: FlexiOption[]; total: number } }>();

/** Forgets the cached lookup pages; call it when the user or tenant changes. */
export const clearFlexiLookupCache = () => cache.clear();

const isAbort = (error: unknown) => (error as { name?: string } | null)?.name === "CanceledError" || (error as { name?: string } | null)?.name === "AbortError" || (error as { code?: string } | null)?.code === "ERR_CANCELED";

interface FlexiMultiSelectProps {
  id: string;
  label: string;
  values: string[];
  labels: Record<string, string>;
  load: FlexiLookupLoader;
  /** Keeps cached pages apart per field. */
  cacheKey: string;
  onChange: (values: string[], labels: Record<string, string>) => void;
  multiple?: boolean;
  placeholder?: string;
  disabled?: boolean;
  /** The values are excluded instead of included. */
  excluded?: boolean;
  noun?: string;
  /** Extra action in the dropdown footer, such as naming the material groups. */
  footerAction?: React.ReactNode;
}

interface Position {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
}

/**
 * Searchable multi select for lookups of any size: the options load page by page from the server (debounced search, stale
 * requests cancelled), only the visible rows are rendered, and the popover floats above the page so it never pushes content.
 */
const FlexiMultiSelect: React.FC<FlexiMultiSelectProps> = ({
  id, label, values, labels, load, cacheKey, onChange, multiple = true, placeholder = "Select", disabled, excluded, noun = "values", footerAction,
}) => {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [mode, setMode] = useState<"all" | "selected">("all");
  const [items, setItems] = useState<FlexiOption[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const [scrollTop, setScrollTop] = useState(0);
  const [position, setPosition] = useState<Position | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const selected = useMemo(() => new Set(values), [values]);
  const knownLabels = useRef<Record<string, string>>({});
  const listId = `${id}-listbox`;

  const selectedRows = useMemo<FlexiOption[]>(() => {
    const text = term.trim().toLowerCase();
    return values
      .map((value) => ({ value, label: labels[value] || knownLabels.current[value] || value }))
      .filter((row) => !text || row.label.toLowerCase().includes(text));
  }, [values, labels, term]);

  const rows = mode === "selected" ? selectedRows : items;

  useEffect(() => {
    const timer = window.setTimeout(() => setTerm(search), 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const fetchPage = useCallback(
    async (index: number, replace: boolean) => {
      const key = `${cacheKey}|${term.trim().toLowerCase()}|${index}`;
      const hit = cache.get(key);
      if (hit && Date.now() - hit.at < CACHE_TTL_MS) {
        setItems((current) => (replace ? hit.value.items : [...current, ...hit.value.items]));
        setTotal(hit.value.total);
        setError(null);
        return;
      }
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setLoading(true);
      setError(null);
      try {
        const page = await load(term, index, PAGE, controller.signal);
        if (controller.signal.aborted) return;
        cache.set(key, { at: Date.now(), value: page });
        page.items.forEach((item) => { knownLabels.current[item.value] = item.label; });
        setItems((current) => (replace ? page.items : [...current, ...page.items]));
        setTotal(page.total);
      } catch (err: unknown) {
        if (isAbort(err) || controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : "Could not load the values.");
      } finally {
        if (abortRef.current === controller) setLoading(false);
      }
    },
    [cacheKey, load, term],
  );

  useEffect(() => {
    if (!open || mode !== "all") return;
    setActive(0);
    setScrollTop(0);
    if (listRef.current) listRef.current.scrollTop = 0;
    void fetchPage(0, true);
  }, [open, mode, fetchPage]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const place = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const width = Math.min(Math.max(rect.width, 300), window.innerWidth - 16);
    const left = Math.min(Math.max(8, rect.left), window.innerWidth - width - 8);
    const below = window.innerHeight - rect.bottom;
    const flip = below < 380 && rect.top > below;
    setPosition(flip ? { left, width, bottom: window.innerHeight - rect.top + 4 } : { left, width, top: rect.bottom + 4 });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    place();
    const onMove = () => place();
    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, true);
    return () => {
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove, true);
    };
  }, [open, place]);

  const close = useCallback((focus: boolean) => {
    setOpen(false);
    setSearch("");
    setTerm("");
    setMode("all");
    abortRef.current?.abort();
    if (focus) triggerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (popoverRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
      close(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close(true);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open, position === null]);

  const toggle = (option: FlexiOption) => {
    knownLabels.current[option.value] = option.label;
    if (!multiple) {
      onChange([option.value], { [option.value]: option.label });
      close(true);
      return;
    }
    const next = selected.has(option.value) ? values.filter((value) => value !== option.value) : [...values, option.value];
    const nextLabels: Record<string, string> = {};
    next.forEach((value) => { nextLabels[value] = value === option.value ? option.label : labels[value] || knownLabels.current[value] || value; });
    onChange(next, nextLabels);
  };

  const selectAllMatching = async () => {
    const collected: FlexiOption[] = [...items];
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    try {
      while (collected.length < Math.min(total, SELECT_ALL_CAP)) {
        const page = await load(term, collected.length, PAGE, controller.signal);
        if (page.items.length === 0) break;
        collected.push(...page.items);
      }
      const merged = new Set(values);
      const nextLabels: Record<string, string> = { ...labels };
      collected.slice(0, SELECT_ALL_CAP).forEach((option) => {
        merged.add(option.value);
        nextLabels[option.value] = option.label;
        knownLabels.current[option.value] = option.label;
      });
      onChange([...merged], nextLabels);
    } catch (err: unknown) {
      if (!isAbort(err)) setError(err instanceof Error ? err.message : "Could not load the values.");
    } finally {
      setLoading(false);
    }
  };

  const viewHeight = Math.min(LIST_MAX, Math.max(rows.length, 1) * ROW_HEIGHT);
  const first = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
  const last = Math.min(rows.length, Math.ceil((scrollTop + viewHeight) / ROW_HEIGHT) + OVERSCAN);

  const onScroll = (event: React.UIEvent<HTMLDivElement>) => {
    const element = event.currentTarget;
    setScrollTop(element.scrollTop);
    const nearEnd = element.scrollTop + element.clientHeight >= element.scrollHeight - ROW_HEIGHT * 6;
    if (mode === "all" && nearEnd && !loading && !error && items.length < total) void fetchPage(items.length, false);
  };

  const reveal = (index: number) => {
    const list = listRef.current;
    if (!list) return;
    const top = index * ROW_HEIGHT;
    if (top < list.scrollTop) list.scrollTop = top;
    else if (top + ROW_HEIGHT > list.scrollTop + list.clientHeight) list.scrollTop = top + ROW_HEIGHT - list.clientHeight;
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close(true);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Home" || event.key === "End") {
      event.preventDefault();
      const next =
        event.key === "Home" ? 0
        : event.key === "End" ? Math.max(0, rows.length - 1)
        : Math.min(Math.max(0, active + (event.key === "ArrowDown" ? 1 : -1)), Math.max(0, rows.length - 1));
      setActive(next);
      reveal(next);
      if (mode === "all" && next >= items.length - 3 && !loading && items.length < total) void fetchPage(items.length, false);
    } else if (event.key === "Enter" && rows[active]) {
      event.preventDefault();
      toggle(rows[active]);
    }
  };

  const summary =
    values.length === 0 ? placeholder
    : values.length === 1 ? labels[values[0]] || knownLabels.current[values[0]] || values[0]
    : `${values.length} selected`;

  const popover = open && position && (
    <div
      ref={popoverRef}
      className="flexi-pop"
      style={{ left: position.left, width: position.width, top: position.top, bottom: position.bottom }}
      onKeyDown={onKeyDown}
      role="presentation"
    >
      <label className="flexi-pop__search">
        <Search size={14} aria-hidden />
        <input
          ref={inputRef}
          type="search"
          value={search}
          placeholder={`Search ${noun} by code or description`}
          aria-label={`Search ${label}`}
          aria-controls={listId}
          aria-activedescendant={rows[active] ? `${id}-opt-${active}` : undefined}
          onChange={(event) => setSearch(event.target.value)}
        />
      </label>
      {multiple && (
        <div className="flexi-pop__tabs" role="group" aria-label="Show">
          <button type="button" className={mode === "all" ? "is-on" : ""} aria-pressed={mode === "all"} onClick={() => setMode("all")}>
            All{mode === "all" && total > 0 ? ` (${total.toLocaleString()})` : ""}
          </button>
          <button type="button" className={mode === "selected" ? "is-on" : ""} aria-pressed={mode === "selected"} onClick={() => setMode("selected")}>
            Selected ({values.length.toLocaleString()})
          </button>
        </div>
      )}
      <div
        ref={listRef}
        id={listId}
        className="flexi-pop__list"
        role="listbox"
        aria-label={label}
        aria-multiselectable={multiple}
        style={{ height: viewHeight }}
        onScroll={onScroll}
      >
        {rows.length === 0 && !loading && !error && (
          <p className="flexi-pop__note">{mode === "selected" ? `No ${noun} selected.` : `No matching ${noun}.`}</p>
        )}
        {rows.length === 0 && loading && [0, 1, 2, 3, 4].map((row) => <div key={row} className="flexi-skel" aria-hidden />)}
        {error && (
          <p className="flexi-pop__note flexi-pop__note--error" role="alert">
            {error} <button type="button" onClick={() => void fetchPage(0, true)}>Retry</button>
          </p>
        )}
        <div style={{ height: rows.length * ROW_HEIGHT, position: "relative" }}>
          {rows.slice(first, last).map((option, offset) => {
            const index = first + offset;
            const on = selected.has(option.value);
            return (
              <div
                key={option.value}
                id={`${id}-opt-${index}`}
                role="option"
                aria-selected={on}
                className={`flexi-opt${on ? " is-on" : ""}${index === active ? " is-active" : ""}`}
                style={{ top: index * ROW_HEIGHT, height: ROW_HEIGHT }}
                onMouseEnter={() => setActive(index)}
                onClick={() => toggle(option)}
              >
                <span className="flexi-opt__box" aria-hidden>{on && <Check size={12} />}</span>
                <span className="flexi-opt__text">{option.label}</span>
                {option.hint && <em>{option.hint}</em>}
              </div>
            );
          })}
        </div>
        {loading && rows.length > 0 && <p className="flexi-pop__note">Loading more...</p>}
      </div>
      <div className="flexi-pop__foot">
        <span aria-live="polite">{values.length.toLocaleString()} selected</span>
        {multiple && mode === "all" && (
          <button type="button" disabled={loading || items.length === 0} onClick={() => void selectAllMatching()}
            title={total > SELECT_ALL_CAP ? `Selects the first ${SELECT_ALL_CAP} matches` : undefined}>
            {total > SELECT_ALL_CAP ? `Select first ${SELECT_ALL_CAP}` : "Select all matching"}
          </button>
        )}
        <button type="button" disabled={values.length === 0} onClick={() => onChange([], {})}>Clear selection</button>
        {footerAction}
      </div>
    </div>
  );

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        className={`flexi-trigger${values.length > 0 ? " has-value" : ""}${open ? " is-open" : ""}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${label}: ${values.length === 0 ? "nothing selected" : `${values.length} selected`}`}
        disabled={disabled}
        onClick={() => (open ? close(false) : setOpen(true))}
        onKeyDown={(event) => {
          if (event.key === "Escape" && open) {
            event.stopPropagation();
            return;
          }
          if ((event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") && !open) {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        <span className="flexi-trigger__text">{excluded && values.length > 0 ? `Not: ${summary}` : summary}</span>
        {values.length > 0 && !disabled && (
          <span
            role="button"
            tabIndex={-1}
            className="flexi-trigger__clear"
            aria-label={`Clear ${label}`}
            onClick={(event) => {
              event.stopPropagation();
              onChange([], {});
            }}
          >
            <X size={13} aria-hidden />
          </span>
        )}
        <ChevronDown size={15} aria-hidden />
      </button>
      {popover && createPortal(popover, document.body)}
    </>
  );
};

export default FlexiMultiSelect;
