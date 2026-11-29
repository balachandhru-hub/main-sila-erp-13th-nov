import React, { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { getLocationTypeRecommendations, type SilaLocationRecommendation } from "../../../api/silaMe/silaOrganizationApi";
import { CAPABILITY_LABELS } from "./silaLocationTabs";

interface SilaLocationAssistantProps {
  typeCode: string;
  disabled?: boolean;
  /** Capability keys already switched on or set explicitly. */
  appliedKeys: string[];
  onApplyCapability: (capabilityKey: string) => void;
}

/**
 * The configuration assistant. Its recommendations are rules over the location type template and master data; they
 * are shown for review and change nothing until the user applies one.
 */
const SilaLocationAssistant: React.FC<SilaLocationAssistantProps> = ({ typeCode, disabled, appliedKeys, onApplyCapability }) => {
  const [items, setItems] = useState<SilaLocationRecommendation[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!typeCode) {
      setItems([]);
      return undefined;
    }
    let cancelled = false;
    getLocationTypeRecommendations(typeCode)
      .then((rows) => { if (!cancelled) { setItems(rows); setFailed(false); } })
      .catch(() => { if (!cancelled) { setItems([]); setFailed(true); } });
    return () => { cancelled = true; };
  }, [typeCode]);

  if (items.length === 0 && !failed) return null;
  const pending = items.filter((item) => item.capabilityKey && !appliedKeys.includes(item.capabilityKey));

  return (
    <section className="lic-lm-assist" aria-label="Configuration assistant" data-testid="location-assistant">
      <div className="lic-lm-toolbar">
        <div>
          <h2 className="lic-lm-h"><Sparkles size={14} aria-hidden /> Configuration assistant</h2>
          <p className="lic-lm-sub">Recommended for this location type. Review them; nothing changes until you apply it.</p>
        </div>
        {pending.length > 0 && !disabled && (
          <button type="button" className="lic-btn lic-btn--ghost" onClick={() => pending.forEach((item) => onApplyCapability(item.capabilityKey as string))}>
            Apply all capabilities ({pending.length})
          </button>
        )}
      </div>
      {failed && <p className="lic-lm-sub">The recommendations could not be loaded.</p>}
      <ul>
        {items.map((item) => (
          <li key={item.key}>
            <span>
              <strong>{item.title}</strong>
              <small>{item.detail}</small>
            </span>
            {item.capabilityKey ? (
              appliedKeys.includes(item.capabilityKey) ? (
                <small>Applied</small>
              ) : (
                <button type="button" className="lic-lm-link" disabled={disabled} onClick={() => onApplyCapability(item.capabilityKey as string)}
                  aria-label={`Apply ${CAPABILITY_LABELS[item.capabilityKey]?.label ?? item.capabilityKey}`}>
                  Apply
                </button>
              )
            ) : (
              <small>{item.severity === "WARNING" ? "Review" : "Info"}</small>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
};

export default SilaLocationAssistant;
