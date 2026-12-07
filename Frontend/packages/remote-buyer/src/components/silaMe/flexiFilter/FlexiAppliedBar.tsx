import React, { useMemo, useState } from "react";
import { X } from "lucide-react";
import { buildChips, removeChip, type FlexiChip, type FlexiFieldDef, type FlexiValues } from "./flexiFilterTypes";

interface FlexiAppliedBarProps {
  defs: FlexiFieldDef[];
  values: FlexiValues;
  onChange: (values: FlexiValues) => void;
  onClearAll: () => void;
}

/** The applied filters as removable chips. Removing one applies the rest at once; a summary chip opens the list of its values. */
const FlexiAppliedBar: React.FC<FlexiAppliedBarProps> = ({ defs, values, onChange, onClearAll }) => {
  const chips = useMemo(() => buildChips(defs, values), [defs, values]);
  const [inspect, setInspect] = useState<string | null>(null);
  if (chips.length === 0) return null;
  const inspected = chips.find((chip) => chip.key === inspect && chip.summaryValues);

  const remove = (chip: FlexiChip, single?: string) => {
    onChange(removeChip(values, chip, single));
    if (!single || (chip.summaryValues?.length ?? 0) <= 1) setInspect(null);
  };

  return (
    <div className="flexi-applied" role="region" aria-label="Applied filters">
      <div className="flexi-applied__chips">
        {chips.map((chip) => (
          <span key={chip.key} className={`flexi-chip${chip.summaryValues ? " is-summary" : ""}`}>
            {chip.summaryValues ? (
              <button type="button" className="flexi-chip__text" aria-expanded={inspect === chip.key} onClick={() => setInspect(inspect === chip.key ? null : chip.key)}>
                {chip.text}
              </button>
            ) : (
              <span className="flexi-chip__text">{chip.text}</span>
            )}
            <button type="button" className="flexi-chip__x" aria-label={`Remove ${chip.text}`} onClick={() => remove(chip)}>
              <X size={12} aria-hidden />
            </button>
          </span>
        ))}
        <button type="button" className="flexi-link" onClick={onClearAll}>Clear all</button>
      </div>
      {inspected?.summaryValues && (
        <ul className="flexi-applied__values" aria-label={inspected.text}>
          {inspected.summaryValues.map((entry) => (
            <li key={entry.value}>
              <span>{entry.label}</span>
              <button type="button" aria-label={`Remove ${entry.label}`} onClick={() => remove(inspected, entry.value)}>
                <X size={12} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default FlexiAppliedBar;
