import React, { useCallback, useEffect, useState } from "react";
import { Loader, toastService } from "@vosox/shared-ui";
import {
  getKitchenOpsPolicy,
  saveKitchenOpsPolicy,
  type SilaKitchenOpsPolicy,
  type SilaKitchenOpsPolicyDocument,
} from "../../../api/silaMe/silaKitchenOpsApi";
import type { LocationTabId } from "./silaLocationTabs";

interface Props {
  locationId: string;
  section: Extract<LocationTabId, "inventory" | "consumption" | "shortage" | "recipe" | "event" | "access" | "alerts">;
  canManage: boolean;
}

const sourceLabel = (sources: Record<string, string>, key: string) => sources[key] ?? "DEFAULT";

const SilaLocationKitchenPolicyPanel: React.FC<Props> = ({ locationId, section, canManage }) => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [policy, setPolicy] = useState<SilaKitchenOpsPolicy | null>(null);
  const [doc, setDoc] = useState<SilaKitchenOpsPolicyDocument>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const row = await getKitchenOpsPolicy(locationId);
      setPolicy(row);
      setDoc(row.policy ?? {});
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Could not load kitchen policy.");
    } finally {
      setLoading(false);
    }
  }, [locationId]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async () => {
    if (!policy) return;
    setSaving(true);
    try {
      const saved = await saveKitchenOpsPolicy(locationId, {
        automaticMseEnabled: policy.automaticMseEnabled,
        shortageQtyTolerance: policy.shortageQtyTolerance,
        shortagePctTolerance: policy.shortagePctTolerance,
        shortageFinancialTolerance: policy.shortageFinancialTolerance,
        shortageThresholdLogic: policy.shortageThresholdLogic,
        physicalCountRequiredForMse: policy.physicalCountRequiredForMse,
        prValidationOnShortage: policy.prValidationOnShortage,
        policy: doc,
      });
      setPolicy(saved);
      setDoc(saved.policy ?? {});
      toastService.success("Kitchen operations policy saved.");
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Could not save kitchen policy.");
    } finally {
      setSaving(false);
    }
  };

  if (loading || !policy) {
    return <Loader />;
  }

  const shortage = (doc.shortage ?? {}) as Record<string, unknown>;
  const consumption = (doc.consumption ?? {}) as Record<string, unknown>;
  const inventory = (doc.inventory ?? {}) as Record<string, unknown>;
  const recipe = (doc.recipe ?? {}) as Record<string, unknown>;
  const event = (doc.event ?? {}) as Record<string, unknown>;
  const alerts = (doc.alerts ?? {}) as Record<string, unknown>;
  const access = (doc.access ?? {}) as Record<string, unknown>;

  const setSectionField = (bucket: keyof SilaKitchenOpsPolicyDocument, key: string, value: unknown) => {
    setDoc((prev) => ({
      ...prev,
      [bucket]: { ...(prev[bucket] as Record<string, unknown> | undefined), [key]: value },
    }));
  };

  return (
    <div className="lic-lm-stack" data-testid={`lm-kitchen-policy-${section}`}>
      <p className="lic-lm-sub">
        Effective culinary policy for this location. Field sources show LOCATION override vs DEFAULT inheritance.
        Engines use these values for automatic MSE, PR validation and consumption controls.
      </p>

      {section === "shortage" && (
        <div className="lic-lm-grid">
          <label className="lic-lm-cap">
            <span>
              <strong>Automatic MSE creation</strong>
              <small>Source: {sourceLabel(policy.fieldSources, "automaticMseEnabled")}</small>
            </span>
            <input
              type="checkbox"
              disabled={!canManage}
              checked={policy.automaticMseEnabled}
              onChange={(e) => {
                setPolicy({ ...policy, automaticMseEnabled: e.target.checked });
                setSectionField("shortage", "automaticMseEnabled", e.target.checked);
              }}
            />
          </label>
          <label>
            Qty tolerance
            <input
              type="number"
              step="0.01"
              disabled={!canManage}
              value={policy.shortageQtyTolerance}
              onChange={(e) => setPolicy({ ...policy, shortageQtyTolerance: Number(e.target.value) })}
            />
          </label>
          <label>
            Percentage tolerance
            <input
              type="number"
              step="0.1"
              disabled={!canManage}
              value={policy.shortagePctTolerance}
              onChange={(e) => setPolicy({ ...policy, shortagePctTolerance: Number(e.target.value) })}
            />
          </label>
          <label>
            Threshold logic
            <select
              disabled={!canManage}
              value={policy.shortageThresholdLogic}
              onChange={(e) => setPolicy({ ...policy, shortageThresholdLogic: e.target.value })}
            >
              <option value="OR">OR</option>
              <option value="AND">AND</option>
            </select>
          </label>
          <label className="lic-lm-cap">
            <span><strong>Physical count required</strong></span>
            <input
              type="checkbox"
              disabled={!canManage}
              checked={policy.physicalCountRequiredForMse}
              onChange={(e) => setPolicy({ ...policy, physicalCountRequiredForMse: e.target.checked })}
            />
          </label>
          <label className="lic-lm-cap">
            <span><strong>PR validation on shortage</strong></span>
            <input
              type="checkbox"
              disabled={!canManage}
              checked={policy.prValidationOnShortage}
              onChange={(e) => setPolicy({ ...policy, prValidationOnShortage: e.target.checked })}
            />
          </label>
          <label>
            Emergency release policy
            <input
              disabled={!canManage}
              value={String(shortage.emergencyReleasePolicy ?? "EXEC_CHEF_APPROVAL")}
              onChange={(e) => setSectionField("shortage", "emergencyReleasePolicy", e.target.value)}
            />
          </label>
          <label>
            Escalation hours
            <input
              type="number"
              disabled={!canManage}
              value={Number(shortage.enquiryEscalationHours ?? 24)}
              onChange={(e) => setSectionField("shortage", "enquiryEscalationHours", Number(e.target.value))}
            />
          </label>
        </div>
      )}

      {section === "consumption" && (
        <div className="lic-lm-grid">
          {([
            ["posConsumptionEnabled", "POS consumption"],
            ["eventConsumptionEnabled", "Event consumption"],
            ["productionConsumptionEnabled", "Production consumption"],
            ["staffMealConsumptionEnabled", "Staff meal consumption"],
          ] as const).map(([key, label]) => (
            <label key={key} className="lic-lm-cap">
              <span><strong>{label}</strong></span>
              <input
                type="checkbox"
                disabled={!canManage}
                checked={consumption[key] !== false}
                onChange={(e) => setSectionField("consumption", key, e.target.checked)}
              />
            </label>
          ))}
          <label>
            Reconciliation frequency
            <input
              disabled={!canManage}
              value={String(consumption.reconciliationFrequency ?? "DAILY")}
              onChange={(e) => setSectionField("consumption", "reconciliationFrequency", e.target.value)}
            />
          </label>
          <label>
            POS sync freshness (minutes)
            <input
              type="number"
              disabled={!canManage}
              value={Number(consumption.posSyncFreshnessMinutes ?? 120)}
              onChange={(e) => setSectionField("consumption", "posSyncFreshnessMinutes", Number(e.target.value))}
            />
          </label>
        </div>
      )}

      {section === "inventory" && (
        <div className="lic-lm-grid">
          <label>
            Inventory source of truth
            <input
              disabled={!canManage}
              value={String(inventory.inventorySourceOfTruth ?? "ERP_WHEN_INTEGRATED")}
              onChange={(e) => setSectionField("inventory", "inventorySourceOfTruth", e.target.value)}
            />
          </label>
          <label>
            Negative stock policy
            <input
              disabled={!canManage}
              value={String(inventory.negativeStockPolicy ?? "BLOCK")}
              onChange={(e) => setSectionField("inventory", "negativeStockPolicy", e.target.value)}
            />
          </label>
          <label>
            Physical count frequency
            <input
              disabled={!canManage}
              value={String(inventory.physicalCountFrequency ?? "RISK_BASED")}
              onChange={(e) => setSectionField("inventory", "physicalCountFrequency", e.target.value)}
            />
          </label>
          <label>
            Minimum stock
            <input
              type="number"
              disabled={!canManage}
              value={inventory.minimumStock == null ? "" : Number(inventory.minimumStock)}
              onChange={(e) => setSectionField("inventory", "minimumStock", e.target.value === "" ? null : Number(e.target.value))}
            />
          </label>
          <label>
            Reorder point
            <input
              type="number"
              disabled={!canManage}
              value={inventory.reorderPoint == null ? "" : Number(inventory.reorderPoint)}
              onChange={(e) => setSectionField("inventory", "reorderPoint", e.target.value === "" ? null : Number(e.target.value))}
            />
          </label>
        </div>
      )}

      {section === "recipe" && (
        <div className="lic-lm-grid">
          <label>
            Default recipe source
            <input
              disabled={!canManage}
              value={String(recipe.defaultRecipeSource ?? "APPROVED_RECIPE_MASTER")}
              onChange={(e) => setSectionField("recipe", "defaultRecipeSource", e.target.value)}
            />
          </label>
          <label className="lic-lm-cap">
            <span><strong>Approved recipe required</strong></span>
            <input
              type="checkbox"
              disabled={!canManage}
              checked={recipe.approvedRecipeRequired !== false}
              onChange={(e) => setSectionField("recipe", "approvedRecipeRequired", e.target.checked)}
            />
          </label>
          <label>
            Portion tolerance %
            <input
              type="number"
              disabled={!canManage}
              value={Number(recipe.defaultPortionTolerancePercent ?? 10)}
              onChange={(e) => setSectionField("recipe", "defaultPortionTolerancePercent", Number(e.target.value))}
            />
          </label>
        </div>
      )}

      {section === "event" && (
        <div className="lic-lm-grid">
          <label>
            Guest variance tolerance %
            <input
              type="number"
              disabled={!canManage}
              value={Number(event.guestVarianceTolerancePercent ?? 10)}
              onChange={(e) => setSectionField("event", "guestVarianceTolerancePercent", Number(e.target.value))}
            />
          </label>
          <label>
            Production buffer %
            <input
              type="number"
              disabled={!canManage}
              value={Number(event.productionBufferPercent ?? 5)}
              onChange={(e) => setSectionField("event", "productionBufferPercent", Number(e.target.value))}
            />
          </label>
          <label className="lic-lm-cap">
            <span><strong>Daily closing required</strong></span>
            <input
              type="checkbox"
              disabled={!canManage}
              checked={event.dailyClosingRequired !== false}
              onChange={(e) => setSectionField("event", "dailyClosingRequired", e.target.checked)}
            />
          </label>
          <label className="lic-lm-cap">
            <span><strong>Recurring meal automation</strong></span>
            <input
              type="checkbox"
              disabled={!canManage}
              checked={event.recurringMealAutomation !== false}
              onChange={(e) => setSectionField("event", "recurringMealAutomation", e.target.checked)}
            />
          </label>
        </div>
      )}

      {section === "alerts" && (
        <div className="lic-lm-caps">
          {([
            ["lowStock", "Low stock"],
            ["predictedShortage", "Predicted shortage"],
            ["unexplainedShortage", "Unexplained shortage"],
            ["missingPosMapping", "Missing POS mapping"],
            ["pendingChefJustification", "Pending chef justification"],
            ["pendingExecutiveChefApproval", "Pending executive chef approval"],
            ["excessiveWaste", "Excessive waste"],
            ["ingredientAlternative", "Ingredient alternative"],
            ["upcomingEventShortage", "Upcoming event shortage"],
            ["dailyClosingReminder", "Daily closing reminder"],
          ] as const).map(([key, label]) => (
            <label key={key} className="lic-lm-cap">
              <span><strong>{label}</strong></span>
              <input
                type="checkbox"
                disabled={!canManage}
                checked={alerts[key] !== false}
                onChange={(e) => setSectionField("alerts", key, e.target.checked)}
              />
            </label>
          ))}
        </div>
      )}

      {section === "access" && (
        <div className="lic-lm-grid">
          <label>
            Escalation hierarchy
            <input
              disabled={!canManage}
              value={String(access.escalationHierarchy ?? "CHEF>EXEC_CHEF>COST_CONTROLLER")}
              onChange={(e) => setSectionField("access", "escalationHierarchy", e.target.value)}
            />
          </label>
          <p className="lic-lm-sub">
            Responsible Chef / Executive Chef user assignments continue to use the User access mapping dialog and Location Manager fields.
            Hierarchy text is enforced by shortage escalation reminders.
          </p>
        </div>
      )}

      {canManage && (
        <footer className="lic-lm-actions">
          <button type="button" className="lic-btn lic-btn--primary" disabled={saving} onClick={() => void save()}>
            {saving ? "Saving…" : "Save kitchen policy"}
          </button>
        </footer>
      )}
    </div>
  );
};

export default SilaLocationKitchenPolicyPanel;
