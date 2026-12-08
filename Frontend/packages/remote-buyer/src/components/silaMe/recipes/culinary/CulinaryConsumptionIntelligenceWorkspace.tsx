import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Loader, toastService } from "@vosox/shared-ui";
import {
  getAlerts,
  getEnquiries,
  respondEnquiry,
  reviewEnquiry,
  type SilaAlert,
  type SilaEnquiry,
} from "../../../../api/silaMe/silaStockCountApi";
import {
  analyzeConsumptionVariance,
  type SilaCulinaryConsumptionVarianceResponse,
} from "../../../../api/silaMe/silaCulinaryAnalyticsApi";
import type { CulinaryWorkspaceKind } from "../silaRecipeRoutes";
import { CulinaryKpis, CulinaryTabs, CulinaryWorkspaceHeader } from "./CulinaryWorkspaceKit";
import {
  calcNetPurchaseRequirement,
  runChickenShortageScenario,
  shouldHoldPrForShortageEnquiry,
} from "./culinaryKitchenConsumptionBridge";
import {
  chickenShortageEvaluatePayload,
  evaluateKitchenShortage,
  type SilaKitchenShortageEvaluateResult,
} from "../../../../api/silaMe/silaKitchenOpsApi";
import "./CulinarySuite.css";
import "./CulinaryConsumptionIntelligence.css";

type TabId =
  | "dashboard"
  | "kitchen-360"
  | "material-360"
  | "shortage"
  | "requests"
  | "closing"
  | "action-centre";

interface Props {
  onOpenWorkspace: (target: CulinaryWorkspaceKind) => void;
}

interface JustificationLine {
  id: string;
  reasonCode: string;
  quantity: number;
  remarks: string;
}

const JUSTIFICATION_REASONS = [
  "Additional Cooking",
  "Additional Portion Usage",
  "Preparation Loss",
  "Trimming Loss",
  "Cooking Loss",
  "Unrecorded Staff Meal",
  "Unrecorded Event Consumption",
  "Buffet Replenishment",
  "Unrecorded Material Transfer",
  "Food Waste",
  "Spoilage",
  "Expiry",
  "Quality Rejection",
  "Incorrect Recipe Portion",
  "Incorrect Recipe Yield",
  "Incorrect POS Mapping",
  "Incorrect UOM Conversion",
  "Stock Counting Error",
  "Delayed ERP Posting",
  "Missing Receipt",
  "Missing Reversal",
  "Other",
] as const;

const CLOSING_CHECKLIST = [
  "POS Synchronization Complete",
  "POS Mapping Exceptions Reviewed",
  "Theoretical Consumption Calculated",
  "Production Consumption Reconciled",
  "Event Consumption Reconciled",
  "Staff Meal Consumption Reconciled",
  "Additional Material Issues Reviewed",
  "Waste Recorded",
  "Returns Reviewed",
  "Required Physical Counts Completed",
  "Shortage Enquiries Reviewed",
  "Pending Corrections Identified",
  "Next-Day Requirements Prepared",
] as const;

const mseLabel = (enquiryNumber: string) =>
  enquiryNumber.startsWith("MSE") ? enquiryNumber : `MSE · ${enquiryNumber}`;

const CulinaryConsumptionIntelligenceWorkspace: React.FC<Props> = ({ onOpenWorkspace }) => {
  const [tab, setTab] = useState<TabId>("dashboard");
  const [loading, setLoading] = useState(true);
  const [enquiries, setEnquiries] = useState<SilaEnquiry[]>([]);
  const [alerts, setAlerts] = useState<SilaAlert[]>([]);
  const [variance, setVariance] = useState<SilaCulinaryConsumptionVarianceResponse | null>(null);
  const [selectedEnquiryId, setSelectedEnquiryId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const chicken = useMemo(() => runChickenShortageScenario(), []);
  const [physicalConfirm, setPhysicalConfirm] = useState("0");
  const [requestedQty, setRequestedQty] = useState("5");
  const [upcomingDemand, setUpcomingDemand] = useState("4");
  const [internalEligible, setInternalEligible] = useState("2");
  const [emergencyRelease, setEmergencyRelease] = useState(false);
  const [closingChecks, setClosingChecks] = useState<Record<string, boolean>>({});
  const [closingRemarks, setClosingRemarks] = useState("");

  const [justificationLines, setJustificationLines] = useState<JustificationLine[]>([
    { id: "1", reasonCode: "Unrecorded Staff Meal", quantity: 1, remarks: "" },
    { id: "2", reasonCode: "Preparation Loss", quantity: 0.5, remarks: "" },
    { id: "3", reasonCode: "Additional Portion Usage", quantity: 0.75, remarks: "" },
  ]);
  const [chefResponse, setChefResponse] = useState("");
  const [reviewComment, setReviewComment] = useState("");
  const [autoMseResult, setAutoMseResult] = useState<SilaKitchenShortageEvaluateResult | null>(null);
  const [autoMseBusy, setAutoMseBusy] = useState(false);
  const [evaluateLocationId, setEvaluateLocationId] = useState("");
  const [evaluateMaterialId, setEvaluateMaterialId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [enq, al, varRes] = await Promise.all([
        getEnquiries(undefined, 0, 200).catch(() => [] as SilaEnquiry[]),
        getAlerts(undefined, 100).catch(() => [] as SilaAlert[]),
        analyzeConsumptionVariance({}).catch(() => null),
      ]);
      setEnquiries(enq);
      setAlerts(al);
      setVariance(varRes);
      if (!selectedEnquiryId && enq.length > 0) setSelectedEnquiryId(enq[0].id);
    } finally {
      setLoading(false);
    }
  }, [selectedEnquiryId]);

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedEnquiry = enquiries.find((e) => e.id === selectedEnquiryId) ?? null;
  const unexplained = chicken.bridge.unexplainedShortage ?? 0;
  const explainedQty = justificationLines.reduce((s, l) => s + Math.max(0, Number(l.quantity) || 0), 0);
  const remainingUnexplained = Math.max(0, unexplained - explainedQty);

  const netReq = calcNetPurchaseRequirement({
    upcomingDemand: Number(upcomingDemand) || null,
    availableToUse: Number(physicalConfirm) || 0,
    incomingConfirmed: 0,
    openPrQty: 0,
    openPoQty: 0,
    internalTransferEligible: Number(internalEligible) || 0,
  });

  const prGate = shouldHoldPrForShortageEnquiry({
    unexplainedShortageQty: unexplained,
    openShortageEnquiry: enquiries.some((e) => !["ACCEPTED", "REJECTED", "CLOSED"].includes(String(e.status).toUpperCase())),
    emergencyReleaseAuthorized: emergencyRelease,
  });

  const openEnquiries = enquiries.filter((e) => !["ACCEPTED", "REJECTED", "CLOSED"].includes(String(e.status).toUpperCase()));
  const pendingChef = enquiries.filter((e) => String(e.status).toUpperCase() === "SENT");
  const pendingExec = enquiries.filter((e) => String(e.status).toUpperCase() === "RESPONDED");

  const material360Rows = chicken.lines.map((line) => ({
    ...line,
    kg: (line.portions * line.gramsPerPortion) / 1000,
  }));

  const submitJustification = async () => {
    if (!selectedEnquiry) {
      toastService.error("Select a Material Shortage Enquiry first.");
      return;
    }
    const summary = [
      chefResponse.trim(),
      ...justificationLines.map((l) => `${l.reasonCode}: ${l.quantity} KG${l.remarks ? ` (${l.remarks})` : ""}`),
      `Total explained: ${explainedQty.toFixed(3)} KG`,
      `Remaining unexplained: ${remainingUnexplained.toFixed(3)} KG`,
    ]
      .filter(Boolean)
      .join("\n");
    setBusy(true);
    try {
      await respondEnquiry(selectedEnquiry.id, justificationLines[0]?.reasonCode || "Other", summary);
      toastService.success("Chef justification submitted.");
      await load();
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Could not submit justification.");
    } finally {
      setBusy(false);
    }
  };

  const submitReview = async (accept: boolean) => {
    if (!selectedEnquiry) {
      toastService.error("Select a Material Shortage Enquiry first.");
      return;
    }
    setBusy(true);
    try {
      await reviewEnquiry(selectedEnquiry.id, accept, reviewComment);
      toastService.success(accept ? "Justification approved (PR decision remains independent)." : "Clarification / rejection recorded.");
      await load();
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Could not save review.");
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="cs2-workspace ci-workspace" data-testid="culinary-consumption-intelligence">
        <Loader />
      </div>
    );
  }

  return (
    <div className="cs2-workspace ci-workspace" data-testid="culinary-consumption-intelligence">
      <CulinaryWorkspaceHeader
        title="Consumption Intelligence"
        subtitle="Local kitchen stock bridge · POS theoretical consumption · Material Shortage Enquiries · Culinary Intelligence"
        testId="ci-header"
        actions={
          <button type="button" className="cs2-btn cs2-btn--ghost" onClick={() => void load()}>
            Refresh
          </button>
        }
      />

      <CulinaryTabs
        ariaLabel="Consumption Intelligence sections"
        testId="ci-tabs"
        active={tab}
        onChange={setTab}
        tabs={[
          { id: "dashboard", label: "Dashboard" },
          { id: "kitchen-360", label: "Kitchen Inventory" },
          { id: "material-360", label: "Material Consumption 360" },
          { id: "shortage", label: "Shortage Enquiries" },
          { id: "requests", label: "Intelligent Requests" },
          { id: "closing", label: "Daily Closing" },
          { id: "action-centre", label: "Action Centre" },
        ]}
      />

      {tab === "dashboard" && (
        <section className="ci-panel" data-testid="ci-dashboard">
          <CulinaryKpis
            ariaLabel="Consumption Intelligence KPIs"
            testId="ci-kpis"
            columns={6}
            items={[
              {
                id: "tracked",
                label: "Tracked Materials",
                value: variance?.rows?.length ?? material360Rows.length,
                tone: "blue",
                onClick: () => setTab("material-360"),
                drillLabel: "Open Material 360",
              },
              {
                id: "theo",
                label: "Today's Theoretical",
                value: `${chicken.theoreticalConsumptionKg.toFixed(2)} KG`,
                hint: "CALCULATED DATA",
                tone: "indigo",
                onClick: () => setTab("material-360"),
              },
              {
                id: "waste",
                label: "Recorded Waste",
                value: "0 KG",
                hint: "VERIFIED when posted",
                tone: "amber",
              },
              {
                id: "unexplained",
                label: "Unexplained Variance",
                value: `${(chicken.bridge.unexplainedShortage ?? 0).toFixed(2)} KG`,
                hint: chicken.bridge.varianceValue != null ? `AED ${chicken.bridge.varianceValue.toFixed(2)}` : undefined,
                tone: "rose",
                onClick: () => setTab("shortage"),
                drillLabel: "Open shortage enquiries",
              },
              {
                id: "open-mse",
                label: "Open Shortage Enquiries",
                value: openEnquiries.length,
                tone: "lavender",
                onClick: () => setTab("shortage"),
              },
              {
                id: "pending-chef",
                label: "Pending Chef Justifications",
                value: pendingChef.length,
                tone: "amber",
                onClick: () => setTab("shortage"),
              },
              {
                id: "pending-exec",
                label: "Pending Exec Chef Approvals",
                value: pendingExec.length,
                tone: "sky",
                onClick: () => setTab("shortage"),
              },
              {
                id: "closing",
                label: "Pending Daily Closures",
                value: Object.values(closingChecks).filter(Boolean).length < CLOSING_CHECKLIST.length ? 1 : 0,
                tone: "green",
                onClick: () => setTab("closing"),
              },
            ]}
          />

          <div className="ci-banner ci-banner--info">
            <strong>CULINARY INTELLIGENCE</strong>
            <span>
              Authoritative stock, POS explosion, shortage detection and PR quantities run on local engines. Advisory Culinary Intelligence is optional and is not required for this workspace.
            </span>
          </div>

          <div className="ci-grid-2">
            <div className="ci-card">
              <h3>Chicken control scenario (TEST 12)</h3>
              <p className="ci-meta">CALCULATED DATA · sample acceptance bridge · local engines only</p>
              <dl className="ci-dl">
                <div><dt>Opening</dt><dd>2 KG</dd></div>
                <div><dt>Receipts</dt><dd>3 KG</dd></div>
                <div><dt>Total available</dt><dd>{chicken.bridge.totalAvailable} KG</dd></div>
                <div><dt>Theoretical consumption</dt><dd>{chicken.theoreticalConsumptionKg.toFixed(2)} KG</dd></div>
                <div><dt>Expected closing</dt><dd>{chicken.bridge.expectedClosing.toFixed(2)} KG</dd></div>
                <div><dt>Physical</dt><dd>0 KG · VERIFIED DATA (scenario)</dd></div>
                <div><dt>Unexplained</dt><dd>{(chicken.bridge.unexplainedShortage ?? 0).toFixed(2)} KG ({(chicken.bridge.varianceAgainstAvailablePercent ?? 0).toFixed(0)}%)</dd></div>
                <div><dt>Variance value</dt><dd>AED {(chicken.bridge.varianceValue ?? 0).toFixed(2)}</dd></div>
                <div><dt>Alert</dt><dd>{chicken.bridge.alert}</dd></div>
              </dl>
              <button type="button" className="cs2-btn" onClick={() => setTab("shortage")}>
                Open Material Shortage Enquiry workflow
              </button>
              <div className="ci-auto-mse" data-testid="ci-auto-mse">
                <h4>Live automatic MSE evaluate</h4>
                <p className="ci-meta">Posts to /api/v1/buyer/sila/kitchen-shortage/evaluate — no external LLM.</p>
                <div className="ci-grid-2">
                  <label className="ci-field">Location ID<input value={evaluateLocationId} onChange={(e) => setEvaluateLocationId(e.target.value)} /></label>
                  <label className="ci-field">Material ID<input value={evaluateMaterialId} onChange={(e) => setEvaluateMaterialId(e.target.value)} /></label>
                </div>
                <button
                  type="button"
                  className="cs2-btn"
                  disabled={autoMseBusy || !evaluateLocationId || !evaluateMaterialId}
                  onClick={() => {
                    void (async () => {
                      setAutoMseBusy(true);
                      try {
                        const result = await evaluateKitchenShortage(
                          chickenShortageEvaluatePayload(evaluateLocationId, evaluateMaterialId),
                        );
                        setAutoMseResult(result);
                        toastService.success(result.message);
                        await load();
                      } catch (err: unknown) {
                        toastService.error(err instanceof Error ? err.message : "Evaluate failed.");
                      } finally {
                        setAutoMseBusy(false);
                      }
                    })();
                  }}
                >
                  {autoMseBusy ? "Evaluating…" : "Run chicken evaluate API"}
                </button>
                {autoMseResult && (
                  <dl className="ci-dl">
                    <div><dt>Outcome</dt><dd>{autoMseResult.outcome}</dd></div>
                    <div><dt>Enquiry</dt><dd>{autoMseResult.enquiryNumber ?? "—"}</dd></div>
                    <div><dt>Created</dt><dd>{String(autoMseResult.createdNewEnquiry)}</dd></div>
                    <div><dt>Duplicate suppressed</dt><dd>{String(autoMseResult.duplicateSuppressed)}</dd></div>
                  </dl>
                )}
              </div>
            </div>
            <div className="ci-card">
              <h3>Stock source of truth</h3>
              <ul className="ci-list">
                <li>ERP Confirmed Stock — integration balance when configured</li>
                <li>Local Operational Estimate — CALCULATED from movements + POS</li>
                <li>Physical Count — VERIFIED after authorized count</li>
                <li>Pending ERP Posting — shown explicitly, never assumed zero</li>
              </ul>
              <button type="button" className="cs2-btn cs2-btn--ghost" onClick={() => onOpenWorkspace("analytics")}>
                Open Analytics variance
              </button>
              <button type="button" className="cs2-btn cs2-btn--ghost" onClick={() => onOpenWorkspace("material-requests")}>
                Open Material Requests
              </button>
            </div>
          </div>
        </section>
      )}

      {tab === "kitchen-360" && (
        <section className="ci-panel" data-testid="ci-kitchen-360">
          <h3>Kitchen Inventory 360</h3>
          <p className="ci-meta">Operational bridge for the controlled chicken material — distinguishes expected vs physical stock.</p>
          <div className="ci-table-wrap">
            <table className="ci-table">
              <thead>
                <tr>
                  <th>Material</th>
                  <th>Base UOM</th>
                  <th>Opening</th>
                  <th>Receipts</th>
                  <th>Transfers In</th>
                  <th>Transfers Out</th>
                  <th>Posted / Theoretical</th>
                  <th>Expected Closing</th>
                  <th>Physical</th>
                  <th>Variance Qty</th>
                  <th>Variance Value</th>
                  <th>Status</th>
                  <th>Source</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>CHICKEN · Chicken</td>
                  <td>KG</td>
                  <td>2</td>
                  <td>3</td>
                  <td>0</td>
                  <td>0</td>
                  <td>{chicken.theoreticalConsumptionKg.toFixed(2)}</td>
                  <td>{chicken.bridge.expectedClosing.toFixed(2)}</td>
                  <td>0</td>
                  <td>{(chicken.bridge.unexplainedShortage ?? 0).toFixed(2)}</td>
                  <td>AED {(chicken.bridge.varianceValue ?? 0).toFixed(2)}</td>
                  <td>{chicken.bridge.alert}</td>
                  <td>Local Operational Estimate</td>
                </tr>
              </tbody>
            </table>
          </div>
          <label className="ci-field">
            Confirm physical count (KG)
            <input value={physicalConfirm} onChange={(e) => setPhysicalConfirm(e.target.value)} />
          </label>
          <p className="ci-meta">Physical counts do not auto-post inventory adjustments — use existing physical inventory approval workflows.</p>
        </section>
      )}

      {tab === "material-360" && (
        <section className="ci-panel" data-testid="ci-material-360">
          <h3>Material Consumption 360 · Chicken</h3>
          <p className="ci-meta">Contribution by recipe from POS theoretical explosion (CALCULATED DATA).</p>
          <div className="ci-table-wrap">
            <table className="ci-table">
              <thead>
                <tr>
                  <th>Recipe / Dish</th>
                  <th>Portions</th>
                  <th>Grams / portion</th>
                  <th>Consumption (KG)</th>
                </tr>
              </thead>
              <tbody>
                {material360Rows.map((row) => (
                  <tr key={row.dishName}>
                    <td>{row.dishName}</td>
                    <td>{row.portions}</td>
                    <td>{row.gramsPerPortion}</td>
                    <td>{row.kg.toFixed(2)}</td>
                  </tr>
                ))}
                <tr className="ci-total-row">
                  <td colSpan={3}>Total theoretical</td>
                  <td>{chicken.theoreticalConsumptionKg.toFixed(2)} KG</td>
                </tr>
              </tbody>
            </table>
          </div>
          {(variance?.rows?.length ?? 0) > 0 && (
            <>
              <h4>Live variance rows</h4>
              <div className="ci-table-wrap">
                <table className="ci-table">
                  <thead>
                    <tr>
                      <th>Material</th>
                      <th>Theoretical</th>
                      <th>Actual</th>
                      <th>Variance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {variance!.rows.slice(0, 25).map((row, idx) => (
                      <tr key={`${row.materialCode ?? "m"}-${idx}`}>
                        <td>{row.materialName ?? row.materialCode ?? "—"}</td>
                        <td>{row.theoreticalQuantity ?? "—"}</td>
                        <td>{row.reconciledActualQuantity ?? "—"}</td>
                        <td>{row.unexplainedVariance ?? row.quantityVariance ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      )}

      {tab === "shortage" && (
        <section className="ci-panel ci-shortage" data-testid="ci-shortage">
          <div className="ci-shortage-layout">
            <aside className="ci-shortage-col">
              <h3>Material Shortage Enquiries (MSE)</h3>
              <p className="ci-meta">Document type SE in platform numbering · surfaced as MSE for culinary ops.</p>
              <ul className="ci-enquiry-list">
                {enquiries.length === 0 && (
                  <li className="ci-empty">
                    No live SE documents yet. Chicken scenario still requires MSE creation when unexplained shortage rules fire.
                    <div className="ci-scenario-box">
                      <strong>Scenario evidence</strong>
                      <span>Expected {chicken.bridge.expectedClosing.toFixed(2)} KG · Physical 0 KG · Unexplained {(chicken.bridge.unexplainedShortage ?? 0).toFixed(2)} KG</span>
                      <span>Alert: {chicken.bridge.alert} → create MSE automatically (TEST 13)</span>
                    </div>
                  </li>
                )}
                {enquiries.map((enq) => (
                  <li key={enq.id}>
                    <button
                      type="button"
                      className={selectedEnquiryId === enq.id ? "is-active" : undefined}
                      onClick={() => setSelectedEnquiryId(enq.id)}
                    >
                      <strong>{mseLabel(enq.enquiryNumber)}</strong>
                      <span>{enq.materialName}</span>
                      <span>{enq.status}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </aside>

            <div className="ci-shortage-col ci-shortage-centre">
              <h3>Chef justification</h3>
              {selectedEnquiry ? (
                <div className="ci-evidence">
                  <p>
                    {selectedEnquiry.materialName} · Expected {selectedEnquiry.systemQty ?? "—"} · Physical {selectedEnquiry.physicalQty ?? "—"} · Difference {selectedEnquiry.shortageQty} {selectedEnquiry.uom}
                  </p>
                </div>
              ) : (
                <div className="ci-evidence">
                  <p>
                    Chicken stock requires clarification. Expected {chicken.bridge.expectedClosing.toFixed(2)} KG · Physical 0 KG · Difference {(chicken.bridge.unexplainedShortage ?? 0).toFixed(2)} KG
                  </p>
                </div>
              )}

              <div className="ci-just-lines">
                {justificationLines.map((line, index) => (
                  <div className="ci-just-line" key={line.id}>
                    <select
                      value={line.reasonCode}
                      onChange={(e) => {
                        const next = [...justificationLines];
                        next[index] = { ...line, reasonCode: e.target.value };
                        setJustificationLines(next);
                      }}
                    >
                      {JUSTIFICATION_REASONS.map((reason) => (
                        <option key={reason} value={reason}>{reason}</option>
                      ))}
                    </select>
                    <input
                      type="number"
                      step="0.01"
                      value={line.quantity}
                      onChange={(e) => {
                        const next = [...justificationLines];
                        next[index] = { ...line, quantity: Number(e.target.value) };
                        setJustificationLines(next);
                      }}
                    />
                    <input
                      placeholder="Remarks"
                      value={line.remarks}
                      onChange={(e) => {
                        const next = [...justificationLines];
                        next[index] = { ...line, remarks: e.target.value };
                        setJustificationLines(next);
                      }}
                    />
                  </div>
                ))}
                <button
                  type="button"
                  className="cs2-btn cs2-btn--ghost"
                  onClick={() =>
                    setJustificationLines((prev) => [
                      ...prev,
                      { id: String(Date.now()), reasonCode: "Other", quantity: 0, remarks: "" },
                    ])
                  }
                >
                  Add explanation line
                </button>
              </div>

              <div className="ci-totals">
                <span>Total explained: <strong>{explainedQty.toFixed(3)} KG</strong></span>
                <span>Remaining unexplained: <strong>{remainingUnexplained.toFixed(3)} KG</strong></span>
              </div>

              <textarea
                className="ci-textarea"
                placeholder="Chef remarks / voice transcript"
                value={chefResponse}
                onChange={(e) => setChefResponse(e.target.value)}
                rows={3}
              />
              <button type="button" className="cs2-btn" disabled={busy || !selectedEnquiry} onClick={() => void submitJustification()}>
                Submit chef justification
              </button>
              {!selectedEnquiry && <p className="ci-meta">Connects to live SE documents when available; scenario math remains local.</p>}
            </div>

            <aside className="ci-shortage-col">
              <h3>Executive Chef review</h3>
              <ul className="ci-list">
                <li>Total available: {chicken.bridge.totalAvailable} KG</li>
                <li>POS theoretical: {chicken.theoreticalConsumptionKg.toFixed(2)} KG</li>
                <li>Expected / Physical: {chicken.bridge.expectedClosing.toFixed(2)} / 0 KG</li>
                <li>Financial impact: AED {(chicken.bridge.varianceValue ?? 0).toFixed(2)}</li>
                <li>Requested additional: {requestedQty} KG</li>
                <li>Recommended replenishment: {netReq.recommendedExternalQty ?? "—"} KG external + {netReq.recommendedInternalTransferQty} KG internal</li>
              </ul>
              <textarea
                className="ci-textarea"
                placeholder="Review comment / clarification request"
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                rows={3}
              />
              <div className="ci-actions">
                <button type="button" className="cs2-btn" disabled={busy || !selectedEnquiry} onClick={() => void submitReview(true)}>
                  Approve justification
                </button>
                <button type="button" className="cs2-btn cs2-btn--ghost" disabled={busy || !selectedEnquiry} onClick={() => void submitReview(false)}>
                  Request clarification / reject
                </button>
              </div>
              <p className="ci-meta">Approving justification does not approve inventory correction or PR release.</p>
            </aside>
          </div>
        </section>
      )}

      {tab === "requests" && (
        <section className="ci-panel" data-testid="ci-requests">
          <h3>Intelligent Material Request</h3>
          <p className="ci-meta">Local net-requirement engine · internal stock first · PR soft-gate against open MSE.</p>
          <div className="ci-grid-3">
            <label className="ci-field">Requested qty (KG)<input value={requestedQty} onChange={(e) => setRequestedQty(e.target.value)} /></label>
            <label className="ci-field">Upcoming demand (KG)<input value={upcomingDemand} onChange={(e) => setUpcomingDemand(e.target.value)} /></label>
            <label className="ci-field">Internal eligible (KG)<input value={internalEligible} onChange={(e) => setInternalEligible(e.target.value)} /></label>
          </div>
          <label className="ci-check">
            <input type="checkbox" checked={emergencyRelease} onChange={(e) => setEmergencyRelease(e.target.checked)} />
            Emergency material release authorized
          </label>
          <dl className="ci-dl">
            <div><dt>Physical / available</dt><dd>{physicalConfirm || "0"} KG</dd></div>
            <div><dt>Recommended internal transfer</dt><dd>{netReq.recommendedInternalTransferQty} KG · {netReq.informationType}</dd></div>
            <div><dt>Recommended external PR</dt><dd>{netReq.recommendedExternalQty ?? "REQUIRES VERIFICATION"} KG</dd></div>
            <div><dt>Chef requested</dt><dd>{requestedQty} KG (not assumed correct)</dd></div>
            <div><dt>PR gate</dt><dd>{prGate.hold ? "HOLD" : "CLEAR"} — {prGate.reason}</dd></div>
          </dl>
          <div className="ci-actions">
            <button type="button" className="cs2-btn" onClick={() => onOpenWorkspace("material-requests")}>
              Open Material Requests
            </button>
            <button type="button" className="cs2-btn cs2-btn--ghost" onClick={() => onOpenWorkspace("procurement")}>
              Open Event Procurement
            </button>
          </div>
          {emergencyRelease && (
            <div className="ci-banner ci-banner--warn">
              Emergency release may fulfil guest service but does not close the Material Shortage Enquiry — discrepancy remains under investigation.
            </div>
          )}
        </section>
      )}

      {tab === "closing" && (
        <section className="ci-panel" data-testid="ci-closing">
          <h3>Daily Kitchen Closing</h3>
          <p className="ci-meta">Exception-first checklist · do not re-enter data already available from POS, events, production or waste.</p>
          <ul className="ci-checklist">
            {CLOSING_CHECKLIST.map((item) => (
              <li key={item}>
                <label>
                  <input
                    type="checkbox"
                    checked={Boolean(closingChecks[item])}
                    onChange={(e) => setClosingChecks((prev) => ({ ...prev, [item]: e.target.checked }))}
                  />
                  {item}
                </label>
              </li>
            ))}
          </ul>
          <textarea
            className="ci-textarea"
            rows={3}
            placeholder="Chef closing remarks"
            value={closingRemarks}
            onChange={(e) => setClosingRemarks(e.target.value)}
          />
          <div className="ci-closing-preview" data-testid="ci-closing-preview">
            <h4>Closing report preview</h4>
            <p>Property / Kitchen · Date · Responsible Chef</p>
            <p>Opening 2 KG · Receipts 3 KG · POS {chicken.theoreticalConsumptionKg.toFixed(2)} KG · Expected {chicken.bridge.expectedClosing.toFixed(2)} KG · Physical 0 KG</p>
            <p>Unexplained {(chicken.bridge.unexplainedShortage ?? 0).toFixed(2)} KG · Open MSE {openEnquiries.length}</p>
            <p>Verified / Calculated / Estimated / Unresolved clearly labelled in exported PDF (Report Studio).</p>
            <button type="button" className="cs2-btn cs2-btn--ghost" onClick={() => onOpenWorkspace("reports")}>
              Open Report Studio for PDF / Excel
            </button>
          </div>
        </section>
      )}

      {tab === "action-centre" && (
        <section className="ci-panel" data-testid="ci-action-centre">
          <h3>Culinary Intelligence Action Centre</h3>
          <div className="ci-table-wrap">
            <table className="ci-table">
              <thead>
                <tr>
                  <th>Priority</th>
                  <th>Type</th>
                  <th>Material / Location</th>
                  <th>Reason</th>
                  <th>Recommended action</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>HIGH</td>
                  <td>UNEXPLAINED_SHORTAGE</td>
                  <td>Chicken · Kitchen</td>
                  <td>Physical 0 vs expected {chicken.bridge.expectedClosing.toFixed(2)} KG</td>
                  <td>Create / review MSE · chef justification</td>
                  <td>OPEN</td>
                </tr>
                {alerts.map((alert) => (
                  <tr key={alert.id}>
                    <td>{alert.severity}</td>
                    <td>{alert.alertType}</td>
                    <td>{[alert.materialName, alert.locationName].filter(Boolean).join(" · ") || "—"}</td>
                    <td>{alert.message}</td>
                    <td>{alert.recommendedAction ?? "Review"}</td>
                    <td>{alert.status}</td>
                  </tr>
                ))}
                {pendingChef.map((enq) => (
                  <tr key={`chef-${enq.id}`}>
                    <td>HIGH</td>
                    <td>PENDING_CHEF_JUSTIFICATION</td>
                    <td>{enq.materialName} · {enq.locationName ?? "Kitchen"}</td>
                    <td>Shortage {enq.shortageQty} {enq.uom}</td>
                    <td>Submit chef justification</td>
                    <td>{enq.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="ci-meta">Alerts are deduplicated by enquiry / material reference. Low stock alone never creates an MSE.</p>
        </section>
      )}
    </div>
  );
};

export default CulinaryConsumptionIntelligenceWorkspace;
