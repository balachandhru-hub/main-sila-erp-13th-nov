import React, { useMemo, useState } from "react";
import { Minus, Pencil, Plus, Search, SlidersHorizontal, X } from "lucide-react";
import {
  SILA_PRICE_STATUSES,
  type SilaMaterialFacetValue,
  type SilaMaterialFacets,
  type SilaMaterialFilters,
} from "../../../api/silaMe/silaInventoryApi";
import { priceStatusLabel } from "../materials/materialFormat";
import GroupNamingDialog, { selectedGroups } from "./SilaMaterialGroupFilter";
import { codeWithDescription } from "./silaMaterialLabel";

interface SilaMaterialAdvancedFiltersProps {
  filters: SilaMaterialFilters;
  facets: SilaMaterialFacets | null;
  canNameGroups: boolean;
  onChange: (change: Partial<SilaMaterialFilters>) => void;
  onClearAll: () => void;
  onClose: () => void;
  onNamed: () => void;
}

interface FilterOption {
  value: string;
  label: string;
  count?: number;
  hint?: string;
}

interface FilterSectionProps {
  id: string;
  title: string;
  options: FilterOption[];
  selected: string[];
  multiple?: boolean;
  searchable?: boolean;
  defaultOpen?: boolean;
  action?: React.ReactNode;
  onToggle: (value: string) => void;
}

const FilterSection: React.FC<FilterSectionProps> = ({ id, title, options, selected, multiple, searchable, defaultOpen, action, onToggle }) => {
  const [open, setOpen] = useState(!!defaultOpen || selected.length > 0);
  const [text, setText] = useState("");
  const shown = useMemo(() => {
    const needle = text.trim().toLowerCase();
    const pool = needle ? options.filter((option) => `${option.label} ${option.value} ${option.hint ?? ""}`.toLowerCase().includes(needle)) : options;
    return pool;
  }, [options, text]);
  const orphans = selected.filter((value) => !options.some((option) => option.value === value));

  return (
    <section className="lic-adv__section" data-testid={`adv-filter-${id}`}>
      <button type="button" className="lic-adv__toggle" aria-expanded={open} aria-controls={`adv-${id}`} onClick={() => setOpen((current) => !current)}>
        {open ? <Minus size={14} aria-hidden /> : <Plus size={14} aria-hidden />}
        <span>{title}</span>
        {selected.length > 0 && <em className="lic-adv__badge">{selected.length}</em>}
      </button>
      {open && (
        <div className="lic-adv__panel" id={`adv-${id}`}>
          {action}
          {searchable && options.length > 8 && (
            <label className="lic-adv__search">
              <Search size={13} aria-hidden />
              <input value={text} placeholder={`Find ${title.toLowerCase()}`} aria-label={`Find ${title.toLowerCase()}`} onChange={(event) => setText(event.target.value)} />
            </label>
          )}
          <ul className="lic-adv__options">
            {shown.length === 0 && orphans.length === 0 && <li className="lic-adv__empty">Nothing to pick</li>}
            {shown.map((option) => (
              <li key={option.value}>
                <label title={option.hint ? `${option.value} · e.g. ${option.hint}` : option.value}>
                  <input
                    type={multiple ? "checkbox" : "radio"}
                    name={`adv-${id}`}
                    checked={selected.includes(option.value)}
                    onChange={() => onToggle(option.value)}
                    onClick={() => {
                      if (!multiple && selected.includes(option.value)) onToggle(option.value);
                    }}
                  />
                  <span>{option.label}</span>
                  {option.count !== undefined && <small>{option.count.toLocaleString()}</small>}
                </label>
              </li>
            ))}
            {orphans.map((value) => (
              <li key={value}>
                <label>
                  <input type={multiple ? "checkbox" : "radio"} name={`adv-${id}`} checked readOnly onClick={() => onToggle(value)} />
                  <span>{value}</span>
                </label>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};

const facetOptions = (facets: SilaMaterialFacetValue[] | undefined, preferDescription: boolean): FilterOption[] =>
  (facets ?? []).map((facet) => ({
    value: facet.value,
    label: preferDescription && facet.description ? facet.description : codeWithDescription(facet.value, facet.description),
    count: facet.count,
    hint: facet.sample ?? undefined,
  }));

/**
 * Faceted filter side panel of the Material Master (opened by "Advanced filters"): collapsible sections, the
 * material group first with its descriptions (Beer, Whisky, Appetizer...), and a clear-all button.
 */
const SilaMaterialAdvancedFilters: React.FC<SilaMaterialAdvancedFiltersProps> = ({ filters, facets, canNameGroups, onChange, onClearAll, onClose, onNamed }) => {
  const [naming, setNaming] = useState(false);
  const groups = facets?.groups ?? [];
  const groupOptions = useMemo(() => {
    const described = facetOptions(groups, true);
    return [...described.filter((option) => groups.find((group) => group.value === option.value)?.description), ...described.filter((option) => !groups.find((group) => group.value === option.value)?.description)];
  }, [groups]);
  const selectedGroupCodes = selectedGroups(filters.materialGroup ?? "");

  const toggleGroup = (code: string) => {
    const next = new Set(selectedGroupCodes);
    if (next.has(code)) next.delete(code);
    else next.add(code);
    onChange({ materialGroup: Array.from(next).join(",") });
  };
  const toggleSingle = (key: "productCategory" | "productType" | "priceStatus") => (value: string) =>
    onChange({ [key]: filters[key] === value ? "" : value });

  const priceOptions: FilterOption[] = SILA_PRICE_STATUSES.map((status) => ({ value: status, label: priceStatusLabel(status) }));
  const anyFilter = Object.values(filters).some((value) => value !== undefined && value !== "" && value !== false);

  return (
    <aside className="lic-adv" aria-label="Advanced filters" data-testid="material-advanced-filters">
      <header className="lic-adv__head">
        <SlidersHorizontal size={15} aria-hidden />
        <h2>Advanced filters</h2>
        <button type="button" className="lic-icon-btn" aria-label="Close advanced filters" title="Close" onClick={onClose}>
          <X size={15} aria-hidden />
        </button>
      </header>
      <FilterSection
        id="group"
        title="Material group"
        options={groupOptions}
        selected={selectedGroupCodes}
        multiple
        searchable
        defaultOpen
        onToggle={toggleGroup}
        action={
          canNameGroups ? (
            <button type="button" className="lic-link lic-adv__name" onClick={() => setNaming(true)}>
              <Pencil size={12} /> Name groups
            </button>
          ) : undefined
        }
      />
      <FilterSection
        id="category"
        title="Product category"
        options={facetOptions(facets?.categories, false)}
        selected={filters.productCategory ? [filters.productCategory] : []}
        searchable
        onToggle={toggleSingle("productCategory")}
      />
      <FilterSection
        id="type"
        title="Product type"
        options={facetOptions(facets?.types, false)}
        selected={filters.productType ? [filters.productType] : []}
        searchable
        onToggle={toggleSingle("productType")}
      />
      <FilterSection
        id="price"
        title="Price status"
        options={priceOptions}
        selected={filters.priceStatus ? [filters.priceStatus] : []}
        onToggle={toggleSingle("priceStatus")}
      />
      <button type="button" className="lic-adv__clear" disabled={!anyFilter} onClick={onClearAll}>
        Clear all
      </button>
      {naming && <GroupNamingDialog groups={groups} onClose={() => setNaming(false)} onSaved={() => { setNaming(false); onNamed(); }} />}
    </aside>
  );
};

export default SilaMaterialAdvancedFilters;
