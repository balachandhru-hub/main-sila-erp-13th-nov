import React, { useCallback, useEffect, useMemo, useState } from "react";
import { toastService } from "@vosox/shared-ui";
import {
  calculateDraftCosting,
  createMaterialRequest,
  submitMaterialRequest,
  type SilaCulinaryCostingResult,
  type SilaCulinaryMaterialRequest,
} from "../../../../api/silaMe/silaCulinaryLifecycleApi";
import {
  bulkAcceptExactMappings,
  getMaterialWorkspace,
  matchDraftMaterials,
  type SilaCulinaryMaterialMappingLine,
  type SilaCulinaryMaterialWorkspace,
} from "../../../../api/silaMe/silaCulinaryMaterialsApi";
import { createPurchaseOrder } from "../../../../api/purchaseOrderApi";
import { getCompanyCodes, getSuppliers, type SilaSupplier } from "../../../../api/silaMe/silaMasterDataApi";
import type { CulinaryIngredientLine, CulinaryLocationContext } from "../../../../api/silaMe/silaCulinaryRecipesApi";
import "./CulinaryAiBuilderOps.css";

export interface OutletCostingDraft {
  locationId: string;
  outletId?: string | null;
  label: string;
  menuPrice: string;
  posCode: string;
  targetFoodCostPercent: string;
}

interface CulinaryAiBuilderCostingPanelProps {
  draftId: string;
  locations: CulinaryLocationContext[];
  selectedLocationIds: string[];
  currency: string;
  targetFoodCostPercent: string;
  menuPrice: string;
  posCode: string;
  onMenuPriceChange: (value: string) => void;
  onPosCodeChange: (value: string) => void;
  onTargetFoodCostPercentChange: (value: string) => void;
  onOutletDraftChange: (drafts: OutletCostingDraft[]) => void;
  outletDrafts: OutletCostingDraft[];
  onApplyIngredientOverrides?: (overrides: Array<{ tempRef: string; manualUnitPrice: number }>) => void;
}

export const CulinaryAiBuilderCostingPanel: React.FC<CulinaryAiBuilderCostingPanelProps> = ({
  draftId,
  locations,
  selectedLocationIds,
  currency,
  targetFoodCostPercent,
  menuPrice,
  posCode,
  onMenuPriceChange,
  onPosCodeChange,
  onTargetFoodCostPercentChange,
  onOutletDraftChange,
  outletDrafts,
}) => {
  const [busy, setBusy] = useState(false);
  const [costing, setCosting] = useState<SilaCulinaryCostingResult | null>(null);
  const [activeOutletLocationId, setActiveOutletLocationId] = useState<string>(selectedLocationIds[0] ?? "");

  const selectedLocations = useMemo(
    () => locations.filter((loc) => selectedLocationIds.includes(loc.locationId)),
    [locations, selectedLocationIds],
  );

  useEffect(() => {
    if (!selectedLocationIds.length) return;
    if (!selectedLocationIds.includes(activeOutletLocationId)) {
      setActiveOutletLocationId(selectedLocationIds[0]);
    }
  }, [selectedLocationIds, activeOutletLocationId]);

  useEffect(() => {
    const next = selectedLocations.map((loc) => {
      const existing = outletDrafts.find((d) => d.locationId === loc.locationId);
      return (
        existing ?? {
          locationId: loc.locationId,
          outletId: loc.outletId,
          label: `${loc.locationName}${loc.outletName ? ` · ${loc.outletName}` : ""}`,
          menuPrice,
          posCode: posCode ? `${posCode}` : "",
          targetFoodCostPercent: targetFoodCostPercent || "30",
        }
      );
    });
    const changed =
      next.length !== outletDrafts.length ||
      next.some((row, idx) => row.locationId !== outletDrafts[idx]?.locationId);
    if (changed) onOutletDraftChange(next);
  }, [selectedLocations, outletDrafts, menuPrice, posCode, targetFoodCostPercent, onOutletDraftChange]);

  const activeOutlet = outletDrafts.find((d) => d.locationId === activeOutletLocationId) ?? outletDrafts[0];

  const runCosting = useCallback(async () => {
    if (!draftId) return;
    setBusy(true);
    try {
      const targetFc = Number(activeOutlet?.targetFoodCostPercent || targetFoodCostPercent || 30);
      const selling = activeOutlet?.menuPrice ? Number(activeOutlet.menuPrice) : undefined;
      const result = await calculateDraftCosting(draftId, {
        outletId: activeOutlet?.outletId ?? null,
        sellingPricePerPortion: selling && Number.isFinite(selling) ? selling : undefined,
        targetFoodCostPercent: Number.isFinite(targetFc) ? targetFc : 30,
        scenarioName: activeOutlet ? `Outlet · ${activeOutlet.label}` : "AI Builder costing",
        saveSnapshot: false,
        isBaseline: true,
      });
      setCosting(result);
      const recommended =
        result.recommendedSellingPriceMarkup ??
        result.recommendedSellingPriceNet ??
        (result.totalCostPerPortion && targetFc > 0
          ? result.totalCostPerPortion / (targetFc / 100)
          : null);
      if (recommended != null && Number.isFinite(recommended) && (!activeOutlet?.menuPrice || Number(activeOutlet.menuPrice) <= 0)) {
        const rounded = recommended.toFixed(2);
        onMenuPriceChange(rounded);
        if (activeOutlet) {
          onOutletDraftChange(
            outletDrafts.map((d) => (d.locationId === activeOutlet.locationId ? { ...d, menuPrice: rounded } : d)),
          );
        }
      }
    } catch (err) {
      toastService.error(err instanceof Error ? err.message : "Unable to calculate costing.");
    } finally {
      setBusy(false);
    }
  }, [
    draftId,
    activeOutlet,
    targetFoodCostPercent,
    onMenuPriceChange,
    onOutletDraftChange,
    outletDrafts,
  ]);

  useEffect(() => {
    void runCosting();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftId, activeOutletLocationId]);

  const updateActiveOutlet = (patch: Partial<OutletCostingDraft>) => {
    if (!activeOutlet) return;
    const next = outletDrafts.map((d) => (d.locationId === activeOutlet.locationId ? { ...d, ...patch } : d));
    onOutletDraftChange(next);
    if (patch.menuPrice != null) onMenuPriceChange(patch.menuPrice);
    if (patch.posCode != null) onPosCodeChange(patch.posCode);
    if (patch.targetFoodCostPercent != null) onTargetFoodCostPercentChange(patch.targetFoodCostPercent);
  };

  return (
    <section className="arb-ops-costing" data-testid="ai-builder-costing-panel">
      <header className="arb-ops-costing__head">
        <div>
          <h3>Costing &amp; menu price</h3>
          <p>Defaults menu price from ingredient costing. Adjust per selected kitchen / outlet.</p>
        </div>
        <button type="button" className="arb-ops-btn" disabled={busy} onClick={() => void runCosting()}>
          {busy ? "Calculating…" : "Recalculate"}
        </button>
      </header>

      {selectedLocations.length > 1 ? (
        <div className="arb-ops-outlet-tabs" role="tablist" aria-label="Outlets for costing">
          {selectedLocations.map((loc) => (
            <button
              key={loc.locationId}
              type="button"
              role="tab"
              aria-selected={activeOutletLocationId === loc.locationId}
              className={activeOutletLocationId === loc.locationId ? "is-active" : undefined}
              onClick={() => setActiveOutletLocationId(loc.locationId)}
            >
              {loc.locationName}
              {loc.outletName ? ` · ${loc.outletName}` : ""}
            </button>
          ))}
        </div>
      ) : null}

      <div className="arb-ops-costing__grid">
        <label>
          <span>Menu price ({currency})</span>
          <input
            type="number"
            min={0}
            step="0.01"
            value={activeOutlet?.menuPrice ?? menuPrice}
            onChange={(e) => updateActiveOutlet({ menuPrice: e.target.value })}
          />
        </label>
        <label>
          <span>POS code</span>
          <input
            value={activeOutlet?.posCode ?? posCode}
            placeholder="e.g. POS-BC-01"
            onChange={(e) => updateActiveOutlet({ posCode: e.target.value.toUpperCase() })}
          />
        </label>
        <label>
          <span>Target food cost %</span>
          <input
            type="number"
            min={1}
            max={90}
            step="0.5"
            value={activeOutlet?.targetFoodCostPercent ?? targetFoodCostPercent}
            onChange={(e) => updateActiveOutlet({ targetFoodCostPercent: e.target.value })}
          />
        </label>
        <label>
          <span>Ingredient cost / portion</span>
          <input
            readOnly
            value={
              costing?.ingredientCostPerPortion != null
                ? `${costing.ingredientCostPerPortion.toFixed(2)} ${currency}`
                : "—"
            }
          />
        </label>
      </div>

      {costing ? (
        <div className="arb-ops-costing__kpis">
          <div>
            <em>Total / portion</em>
            <strong>
              {costing.totalCostPerPortion.toFixed(2)} {currency}
            </strong>
          </div>
          <div>
            <em>Food cost %</em>
            <strong>{costing.foodCostPercent != null ? `${costing.foodCostPercent.toFixed(1)}%` : "—"}</strong>
          </div>
          <div>
            <em>Recommended menu</em>
            <strong>
              {(costing.recommendedSellingPriceMarkup ?? costing.recommendedSellingPriceNet ?? 0).toFixed(2)} {currency}
            </strong>
          </div>
          <div>
            <em>Completeness</em>
            <strong>{costing.costCompleteness}</strong>
          </div>
        </div>
      ) : null}

      {costing?.lines?.length ? (
        <div className="arb-ops-costing__lines">
          <h4>Ingredient cost breakdown</h4>
          <ul>
            {costing.lines.slice(0, 12).map((line) => (
              <li key={line.tempRef}>
                <span>{line.description}</span>
                <strong>
                  {line.ingredientCost != null ? `${line.ingredientCost.toFixed(2)} ${currency}` : "No price"}
                </strong>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
};

interface MaterialCreateFormState {
  proposedDescription: string;
  baseUom: string;
  materialGroup: string;
  brand: string;
  estimatedUnitPrice: string;
  currency: string;
  suggestedSupplier: string;
  businessJustification: string;
  packSize: string;
}

interface CulinaryAiBuilderMaterialCreateModalProps {
  open: boolean;
  ingredient: CulinaryIngredientLine | null;
  draftId: string;
  propertyId?: string | null;
  currency: string;
  onClose: () => void;
  onSubmitted: (request: SilaCulinaryMaterialRequest) => void;
}

export const CulinaryAiBuilderMaterialCreateModal: React.FC<CulinaryAiBuilderMaterialCreateModalProps> = ({
  open,
  ingredient,
  draftId,
  propertyId,
  currency,
  onClose,
  onSubmitted,
}) => {
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState<MaterialCreateFormState>({
    proposedDescription: "",
    baseUom: "KG",
    materialGroup: "",
    brand: "",
    estimatedUnitPrice: "",
    currency,
    suggestedSupplier: "",
    businessJustification: "Required for AI Recipe Builder — material not available in ERP.",
    packSize: "",
  });

  useEffect(() => {
    if (!open || !ingredient) return;
    setForm({
      proposedDescription: ingredient.description || ingredient.normalized_description || "",
      baseUom: (ingredient.recipe_uom || "KG").toUpperCase(),
      materialGroup: ingredient.category || "",
      brand: ingredient.brand_preference || "",
      estimatedUnitPrice: "",
      currency,
      suggestedSupplier: "",
      businessJustification: `Create material for recipe ingredient "${ingredient.description}" (${ingredient.temp_ref}).`,
      packSize: "",
    });
  }, [open, ingredient, currency]);

  if (!open || !ingredient) return null;

  const submit = async () => {
    if (!form.proposedDescription.trim()) {
      toastService.error("Description is required.");
      return;
    }
    if (!form.baseUom.trim()) {
      toastService.error("Base UOM is required.");
      return;
    }
    if (!form.estimatedUnitPrice || Number(form.estimatedUnitPrice) <= 0) {
      toastService.error("Estimated unit price is required.");
      return;
    }
    setBusy(true);
    try {
      const priceNote = `Estimated unit price: ${Number(form.estimatedUnitPrice).toFixed(2)} ${form.currency}/${form.baseUom}`;
      const created = await createMaterialRequest({
        requestType: "NEW_MATERIAL",
        proposedDescription: form.proposedDescription.trim(),
        longDescription: `${form.proposedDescription.trim()}. ${priceNote}`,
        ingredientCategory: form.materialGroup || ingredient.category || null,
        materialGroup: form.materialGroup || null,
        brand: form.brand || null,
        propertyId: propertyId || null,
        baseUom: form.baseUom.trim().toUpperCase(),
        packSize: form.packSize ? Number(form.packSize) : null,
        suggestedSupplier: form.suggestedSupplier || null,
        businessJustification: `${form.businessJustification}\n${priceNote}`,
        productSpecification: priceNote,
        dataOrigin: "CHEF_ENTERED",
        links: [
          {
            draftId,
            ingredientTempRef: ingredient.temp_ref,
            ingredientDescription: ingredient.description,
            requiredQuantity: ingredient.quantity,
            recipeUom: ingredient.recipe_uom,
          },
        ],
      });
      const submitted = await submitMaterialRequest(created.id);
      toastService.success(`Material request ${submitted.requestReference} submitted for approval.`);
      onSubmitted(submitted);
      onClose();
    } catch (err) {
      toastService.error(err instanceof Error ? err.message : "Unable to submit material creation request.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="arb-ops-modal" role="dialog" aria-modal="true" aria-label="Create material in ERP">
      <div className="arb-ops-modal__panel">
        <header>
          <h3>Create material in ERP</h3>
          <p>Mandatory fields for product creation. Submits for approval, then material creation API runs after approve.</p>
        </header>
        <div className="arb-ops-modal__grid">
          <label className="arb-ops-wide">
            <span>Description *</span>
            <input
              value={form.proposedDescription}
              onChange={(e) => setForm((prev) => ({ ...prev, proposedDescription: e.target.value }))}
            />
          </label>
          <label>
            <span>Base UOM *</span>
            <input value={form.baseUom} onChange={(e) => setForm((prev) => ({ ...prev, baseUom: e.target.value }))} />
          </label>
          <label>
            <span>Unit price *</span>
            <input
              type="number"
              min={0.01}
              step="0.01"
              value={form.estimatedUnitPrice}
              onChange={(e) => setForm((prev) => ({ ...prev, estimatedUnitPrice: e.target.value }))}
            />
          </label>
          <label>
            <span>Currency</span>
            <input value={form.currency} onChange={(e) => setForm((prev) => ({ ...prev, currency: e.target.value }))} />
          </label>
          <label>
            <span>Material group</span>
            <input
              value={form.materialGroup}
              onChange={(e) => setForm((prev) => ({ ...prev, materialGroup: e.target.value }))}
            />
          </label>
          <label>
            <span>Brand</span>
            <input value={form.brand} onChange={(e) => setForm((prev) => ({ ...prev, brand: e.target.value }))} />
          </label>
          <label>
            <span>Pack size</span>
            <input
              type="number"
              min={0}
              value={form.packSize}
              onChange={(e) => setForm((prev) => ({ ...prev, packSize: e.target.value }))}
            />
          </label>
          <label>
            <span>Suggested supplier</span>
            <input
              value={form.suggestedSupplier}
              onChange={(e) => setForm((prev) => ({ ...prev, suggestedSupplier: e.target.value }))}
            />
          </label>
          <label className="arb-ops-wide">
            <span>Justification</span>
            <textarea
              rows={3}
              value={form.businessJustification}
              onChange={(e) => setForm((prev) => ({ ...prev, businessJustification: e.target.value }))}
            />
          </label>
        </div>
        <footer>
          <button type="button" className="arb-ops-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="arb-ops-primary" onClick={() => void submit()} disabled={busy}>
            {busy ? "Submitting…" : "Submit for approval"}
          </button>
        </footer>
      </div>
    </div>
  );
};

interface CulinaryAiBuilderCreatePoModalProps {
  open: boolean;
  line: SilaCulinaryMaterialMappingLine | null;
  plantCode?: string | null;
  currency: string;
  onClose: () => void;
  onCreated: () => void;
}

export const CulinaryAiBuilderCreatePoModal: React.FC<CulinaryAiBuilderCreatePoModalProps> = ({
  open,
  line,
  plantCode,
  currency,
  onClose,
  onCreated,
}) => {
  const [busy, setBusy] = useState(false);
  const [supplierQuery, setSupplierQuery] = useState("");
  const [suppliers, setSuppliers] = useState<SilaSupplier[]>([]);
  const [supplierId, setSupplierId] = useState("");
  const [companyCode, setCompanyCode] = useState("");
  const [qty, setQty] = useState("");
  const [unitPrice, setUnitPrice] = useState("");

  useEffect(() => {
    if (!open || !line) return;
    const shortage = Math.max(line.indicativeShortage ?? 0, line.requiredQuantity || 1);
    setQty(String(shortage));
    setUnitPrice(line.unitPrice != null ? String(line.unitPrice) : "");
    setSupplierId("");
    setSupplierQuery("");
    void getSuppliers("", "ACTIVE", { index: 0, limit: 20 })
      .then(setSuppliers)
      .catch(() => setSuppliers([]));
    void getCompanyCodes("", { index: 0, limit: 10 })
      .then((rows) => {
        if (rows[0]?.code) setCompanyCode(rows[0].code);
      })
      .catch(() => undefined);
  }, [open, line]);

  useEffect(() => {
    if (!open) return;
    const handle = window.setTimeout(() => {
      void getSuppliers(supplierQuery, "ACTIVE", { index: 0, limit: 20 })
        .then(setSuppliers)
        .catch(() => setSuppliers([]));
    }, 250);
    return () => window.clearTimeout(handle);
  }, [supplierQuery, open]);

  if (!open || !line) return null;

  const submit = async () => {
    const supplier = suppliers.find((s) => s.id === supplierId);
    if (!supplier) {
      toastService.error("Select a supplier.");
      return;
    }
    if (!companyCode.trim()) {
      toastService.error("Company code is required.");
      return;
    }
    if (!plantCode) {
      toastService.error("Plant code is missing for this kitchen.");
      return;
    }
    if (!line.materialCode) {
      toastService.error("Material code is required to create a PO.");
      return;
    }
    const quantity = Number(qty);
    const price = Number(unitPrice);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      toastService.error("Enter a valid quantity.");
      return;
    }
    if (!Number.isFinite(price) || price < 0) {
      toastService.error("Enter a valid unit price.");
      return;
    }
    setBusy(true);
    try {
      const delivery = new Date();
      delivery.setDate(delivery.getDate() + 3);
      await createPurchaseOrder({
        supplierId: supplier.id,
        supplierCode: supplier.supplierCode,
        companyCode: companyCode.trim(),
        plantCode,
        currency: line.currency || currency || "AED",
        purchasingOrganization: companyCode.trim(),
        purchasingGroup: "001",
        purchaseOrderType: "NB",
        deliveryDate: delivery.toISOString().slice(0, 10),
        lines: [
          {
            materialCode: line.materialCode,
            description: line.materialDescription || line.originalDescription,
            quantity,
            unitOfMeasure: line.stockUom || line.baseUom || line.recipeUom || "EA",
            unitPrice: price,
          },
        ],
      });
      toastService.success("Purchase order created.");
      onCreated();
      onClose();
    } catch (err) {
      toastService.error(err instanceof Error ? err.message : "Unable to create purchase order.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="arb-ops-modal" role="dialog" aria-modal="true" aria-label="Create purchase order">
      <div className="arb-ops-modal__panel">
        <header>
          <h3>Create PO — low stock</h3>
          <p>
            {line.materialDescription || line.originalDescription}
            {line.materialCode ? ` · ${line.materialCode}` : ""}
          </p>
        </header>
        <div className="arb-ops-modal__grid">
          <label className="arb-ops-wide">
            <span>Supplier search</span>
            <input value={supplierQuery} onChange={(e) => setSupplierQuery(e.target.value)} placeholder="Search suppliers" />
          </label>
          <label className="arb-ops-wide">
            <span>Supplier *</span>
            <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
              <option value="">Select supplier</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.supplierCode} · {s.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Company code *</span>
            <input value={companyCode} onChange={(e) => setCompanyCode(e.target.value)} />
          </label>
          <label>
            <span>Plant</span>
            <input readOnly value={plantCode || "—"} />
          </label>
          <label>
            <span>Quantity *</span>
            <input type="number" min={0.001} step="0.001" value={qty} onChange={(e) => setQty(e.target.value)} />
          </label>
          <label>
            <span>Unit price *</span>
            <input type="number" min={0} step="0.01" value={unitPrice} onChange={(e) => setUnitPrice(e.target.value)} />
          </label>
        </div>
        <footer>
          <button type="button" className="arb-ops-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="arb-ops-primary" onClick={() => void submit()} disabled={busy}>
            {busy ? "Creating…" : "Create PO"}
          </button>
        </footer>
      </div>
    </div>
  );
};

const needsAutomaticMatch = (ws: SilaCulinaryMaterialWorkspace): boolean => {
  if (!ws.lines.length) return true;
  // Fresh sync creates UNMATCHED rows before the matcher runs.
  // Only auto-match when the draft has never been matched (avoid rematch loops on unresolved lines).
  if (ws.lastMatchedOnUtc) return false;
  return ws.lines.some((line) => {
    const status = (line.mappingStatus || "").toUpperCase();
    if (/CONFIRMED|REJECTED|PENDING_MATERIAL_REQUEST|EXACT_MATCH|VERIFIED_ALIAS|SUGGESTED_MATCH|MULTIPLE_CANDIDATES/i.test(status)) {
      return false;
    }
    return /UNMATCHED|MISSING|PENDING|NO_MATERIAL/i.test(status) || (!line.materialCode && !(line.candidates?.length));
  });
};

export function useAiBuilderMaterialWorkspace(draftId: string | null | undefined) {
  const [workspace, setWorkspace] = useState<SilaCulinaryMaterialWorkspace | null>(null);
  const [loading, setLoading] = useState(false);
  const [matching, setMatching] = useState(false);
  const [matchSummary, setMatchSummary] = useState<{
    totalIngredients: number;
    successfullyMatched: number;
    suggestedMatches: number;
    needsReview: number;
    noEligibleMaterial: number;
  } | null>(null);
  const [submittedRequests, setSubmittedRequests] = useState<Record<string, SilaCulinaryMaterialRequest>>({});

  const applyWorkspace = useCallback((ws: SilaCulinaryMaterialWorkspace) => {
    setWorkspace(ws);
    setMatchSummary({
      totalIngredients: ws.kpis.totalIngredients,
      successfullyMatched: ws.kpis.confirmedMappings + ws.kpis.exactMatches + ws.kpis.aliasMatches,
      suggestedMatches: ws.kpis.suggestedMatches,
      needsReview: ws.kpis.pendingReview,
      noEligibleMaterial: ws.kpis.missingMaterials,
    });
  }, []);

  const runMatch = useCallback(
    async (opts?: { unresolvedOnly?: boolean; useAiDisambiguation?: boolean; bulkAcceptExact?: boolean }) => {
      if (!draftId) return null;
      setMatching(true);
      try {
        let ws = await matchDraftMaterials(draftId, {
          unresolvedOnly: opts?.unresolvedOnly ?? true,
          useAiDisambiguation: opts?.useAiDisambiguation ?? true,
        });
        if (opts?.bulkAcceptExact !== false) {
          try {
            ws = await bulkAcceptExactMappings(draftId);
          } catch {
            // Exact bulk accept is best-effort after ranking.
          }
        }
        applyWorkspace(ws);
        return ws;
      } finally {
        setMatching(false);
      }
    },
    [applyWorkspace, draftId],
  );

  const refresh = useCallback(
    async (opts?: { forceMatch?: boolean }) => {
      if (!draftId) {
        setWorkspace(null);
        setMatchSummary(null);
        return null;
      }
      setLoading(true);
      try {
        let ws = await getMaterialWorkspace(draftId);
        if (opts?.forceMatch || needsAutomaticMatch(ws)) {
          setMatching(true);
          try {
            ws = await matchDraftMaterials(draftId, {
              unresolvedOnly: true,
              useAiDisambiguation: true,
            });
            try {
              ws = await bulkAcceptExactMappings(draftId);
            } catch {
              // ignore bulk accept failures; ranked suggestions remain for chef review
            }
          } finally {
            setMatching(false);
          }
        }
        applyWorkspace(ws);
        return ws;
      } catch {
        setWorkspace(null);
        setMatchSummary(null);
        return null;
      } finally {
        setLoading(false);
      }
    },
    [applyWorkspace, draftId],
  );

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const lineByTempRef = useMemo(() => {
    const map = new Map<string, SilaCulinaryMaterialMappingLine>();
    for (const line of workspace?.lines ?? []) map.set(line.ingredientTempRef, line);
    return map;
  }, [workspace]);

  return {
    workspace,
    loading,
    matching,
    matchSummary,
    refresh,
    runMatch,
    matchAll: () => runMatch({ unresolvedOnly: true, useAiDisambiguation: true, bulkAcceptExact: true }),
    lineByTempRef,
    submittedRequests,
    rememberRequest: (tempRef: string, request: SilaCulinaryMaterialRequest) =>
      setSubmittedRequests((prev) => ({ ...prev, [tempRef]: request })),
  };
}

export function resolveIngredientOpsStatus(
  ingredient: CulinaryIngredientLine,
  line: SilaCulinaryMaterialMappingLine | undefined,
  pendingRequest?: SilaCulinaryMaterialRequest,
): {
  tone: "green" | "amber" | "rose" | "slate";
  label: string;
  canCreateMaterial: boolean;
  canCreatePo: boolean;
} {
  const status = (line?.mappingStatus || ingredient.material_mapping_status || "").toUpperCase();
  const resulting = pendingRequest?.resultingMaterialCode || pendingRequest?.status;
  if (
    status.includes("CONFIRMED") ||
    status.includes("MAPPED") ||
    line?.materialCode ||
    (resulting && ["CREATED", "RESOLVED", "MATERIAL_AVAILABLE", "SYNCHRONIZED"].some((s) => String(resulting).toUpperCase().includes(s)))
  ) {
    return { tone: "green", label: line?.materialCode ? `Mapped · ${line.materialCode}` : "Material ready", canCreateMaterial: false, canCreatePo: Boolean(line && (line.stockStatus === "SHORTAGE" || (line.indicativeShortage ?? 0) > 0)) };
  }
  if (pendingRequest && ["SUBMITTED", "PENDING_APPROVAL", "APPROVED", "CREATION_PENDING"].includes(pendingRequest.status.toUpperCase())) {
    return { tone: "amber", label: `Request ${pendingRequest.status}`, canCreateMaterial: false, canCreatePo: false };
  }
  const missing =
    !line?.materialId ||
    status.includes("MISSING") ||
    status.includes("PENDING") ||
    line?.missingClassification === "MISSING_MATERIAL";
  if (missing) {
    return { tone: "rose", label: "Material unavailable", canCreateMaterial: true, canCreatePo: false };
  }
  if (line && (line.stockStatus === "SHORTAGE" || line.stockStatus === "LOW" || (line.indicativeShortage ?? 0) > 0)) {
    return { tone: "amber", label: "Low stock", canCreateMaterial: false, canCreatePo: Boolean(line.materialCode) };
  }
  return { tone: "slate", label: status || "Review mapping", canCreateMaterial: false, canCreatePo: false };
}
