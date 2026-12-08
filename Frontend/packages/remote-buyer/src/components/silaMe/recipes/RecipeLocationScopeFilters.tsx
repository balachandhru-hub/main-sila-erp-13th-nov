import React, { useEffect, useMemo, useState } from "react";
import { getMyLocations, type SilaLocation } from "../../../api/silaMe/silaInventoryApi";
import SilaLocationTreePicker from "../inventory/SilaLocationTreePicker";
import {
  buildLocationTree,
  defaultSelection,
  selectionToFilter,
  treeLeafIds,
  type SilaPropertyNode,
} from "../inventory/silaLocationTree";
import "../inventory/SilaInventoryCommandCenter.css";

/** Applied scope for Recipe Studio catalog / overview (same model as Live Inventory). */
export type RecipeLocationScope = {
  /** Null until locations load. */
  selected: Set<string> | null;
  /** True when every leaf is selected (or tree is empty). */
  allSelected: boolean;
  propertyIds?: string;
  locationIds?: string;
};

export const EMPTY_RECIPE_LOCATION_SCOPE: RecipeLocationScope = {
  selected: null,
  allSelected: true,
};

interface RecipeLocationScopeFiltersProps {
  value: RecipeLocationScope;
  onChange: (next: RecipeLocationScope) => void;
  testId?: string;
  className?: string;
}

const toScope = (tree: SilaPropertyNode[], selected: Set<string>): RecipeLocationScope => {
  const total = treeLeafIds(tree).length;
  const allSelected = total === 0 || selected.size === total;
  const filter = selectionToFilter(tree, selected);
  return {
    selected,
    allSelected,
    propertyIds: filter.propertyIds,
    locationIds: filter.locationIds,
  };
};

/** Live Inventory–style “All properties” tree for Recipe Studio. */
const RecipeLocationScopeFilters: React.FC<RecipeLocationScopeFiltersProps> = ({
  value,
  onChange,
  testId = "recipe-location-scope-filters",
  className = "",
}) => {
  const [locations, setLocations] = useState<SilaLocation[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getMyLocations()
      .then((rows) => {
        if (cancelled) return;
        setLocations(rows);
        setReady(true);
      })
      .catch(() => {
        if (cancelled) return;
        setLocations([]);
        setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const tree = useMemo(() => buildLocationTree(locations), [locations]);

  useEffect(() => {
    if (!ready || value.selected !== null) return;
    const initial = defaultSelection(tree, locations, { canViewAll: true, isAdmin: true });
    onChange(toScope(tree, initial));
  }, [ready, tree, locations, value.selected, onChange]);

  const selected = value.selected ?? new Set<string>();

  return (
    <section
      className={`rsp-glass rsp-location-filters rsp-location-filters--tree ${className}`.trim()}
      aria-label="Property and outlet filter"
      data-testid={testId}
    >
      <div className="rsp-location-filters__tree" data-testid={`${testId}-tree`}>
        <span className="sila-label">Property / outlet</span>
        {tree.length === 0 ? (
          <p className="rsp-location-filters__empty">No authorized properties or outlets yet.</p>
        ) : (
          <SilaLocationTreePicker
            tree={tree}
            selected={selected}
            onApply={(next) => onChange(toScope(tree, next))}
          />
        )}
      </div>
    </section>
  );
};

export default RecipeLocationScopeFilters;
