import React, { useMemo, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import type {
  SilaCulinaryEvent,
  SilaCulinaryEventReadiness,
  SilaCulinaryEventSimulationResult,
  SilaCulinaryMaterialPreviewLine,
  SilaCulinaryMenuLine,
} from "../../../../api/silaMe/silaCulinaryEventMenuApi";
import { formatEventMoney } from "./culinaryEventMenuHelpers";
import MaterialThumb from "../../shared/MaterialThumb";
import SilaRecipePicture from "../SilaRecipePicture";
import silaLogoUrl from "../../../../../../shared-ui/src/assets/sila-logo.png";
import fiveLogoUrl from "../../../../../../shared-ui/src/assets/five-logo.png";
import "./CulinaryEventStudioPanels.css";

export type ApprovalStatusTone = "passed" | "warning" | "blocked" | "neutral";

export function readinessTone(status?: string | null): ApprovalStatusTone {
  const s = (status || "").toUpperCase();
  if (s === "PASSED" || s === "PASS" || s === "OK") return "passed";
  if (s === "WARNING" || s === "WARN") return "warning";
  if (s === "BLOCKED" || s === "FAIL" || s === "FAILED" || s === "ERROR") return "blocked";
  return "neutral";
}

function groupMenuByCourse(lines: SilaCulinaryMenuLine[]) {
  const map = new Map<string, SilaCulinaryMenuLine[]>();
  for (const line of lines) {
    const course = line.courseName || "Unassigned";
    const bucket = map.get(course) ?? [];
    bucket.push(line);
    map.set(course, bucket);
  }
  return [...map.entries()].map(([course, items]) => ({ course, items }));
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function statusColor(tone: ApprovalStatusTone): { bg: string; fg: string; label: string } {
  if (tone === "passed") return { bg: "#edf5ec", fg: "#3f7a38", label: "PASSED" };
  if (tone === "warning") return { bg: "#fdf3e0", fg: "#b7791f", label: "WARNING" };
  if (tone === "blocked") return { bg: "#fdecea", fg: "#c0392b", label: "BLOCKED" };
  return { bg: "#eef2ff", fg: "#4338ca", label: "INFO" };
}

function moneyOrDash(
  amount: number | null | undefined,
  currency: string | null | undefined,
  costVisible: boolean,
): string {
  if (!costVisible || amount == null) return "—";
  return formatEventMoney(amount, currency);
}

function buildFinancials(
  event: SilaCulinaryEvent,
  sim: SilaCulinaryEventSimulationResult | null | undefined,
) {
  const foodCost = event.costVisible
    ? (sim?.totalMenuCost ?? event.totalEstimatedMenuCost ?? null)
    : null;
  const ingredientCost = event.costVisible
    ? (sim?.totalFoodCost ?? event.totalEstimatedMenuCost ?? null)
    : null;
  const budget = event.combinedMenuBudget ?? event.approvedBudget ?? sim?.menuBudget ?? null;
  const revenue = event.totalEstimatedRevenue
    ?? sim?.estimatedRevenue
    ?? (event.netPricePerGuest != null ? event.netPricePerGuest * event.planningGuests : null);
  const profit =
    event.costVisible && revenue != null && foodCost != null ? revenue - foodCost : null;
  const marginPct =
    event.costVisible && revenue != null && revenue > 0 && foodCost != null
      ? ((revenue - foodCost) / revenue) * 100
      : event.menuCostPercent != null
        ? 100 - event.menuCostPercent
        : null;
  return { foodCost, ingredientCost, budget, revenue, profit, marginPct };
}

export function buildApprovalPackageHtml(args: {
  event: SilaCulinaryEvent;
  mealPeriod?: string | null;
  materials: SilaCulinaryMaterialPreviewLine[];
  readiness: SilaCulinaryEventReadiness | null;
  simulation?: SilaCulinaryEventSimulationResult | null;
  logoDataUri?: string | null;
  fiveLogoDataUri?: string | null;
}): string {
  const { event, mealPeriod, materials, readiness, simulation, logoDataUri, fiveLogoDataUri } = args;
  const lines = event.primaryMenu?.lines ?? [];
  const courses = groupMenuByCourse(lines);
  const shortfalls = materials.filter(
    (m) => m.onHandStock != null && Number(m.requiredQty) > Number(m.onHandStock),
  );
  const pendingChecks = (readiness?.checks ?? []).filter((c) => readinessTone(c.status) !== "passed");
  const fin = buildFinancials(event, simulation);
  const cur = event.currency;

  const menuHtml = courses
    .map((group) => {
      const rows = group.items
        .map((line) => {
          const cost = moneyOrDash(line.estimatedLineCost, cur, line.costVisible);
          const initial = (line.dishName || "?").slice(0, 1).toUpperCase();
          return `
            <tr>
              <td class="pic"><span class="thumb">${escapeHtml(initial)}</span></td>
              <td>
                <div class="dish">${escapeHtml(line.dishName)}</div>
                <div class="meta">${escapeHtml(line.recipeCode ? `${line.recipeCode} v${line.recipeVersion ?? ""}` : "Draft / unmapped")}</div>
              </td>
              <td>${escapeHtml(String(line.portionSize))} ${escapeHtml(line.portionUom || "")}</td>
              <td class="num">${escapeHtml(String(line.plannedPortions))}</td>
              <td class="num">${escapeHtml(cost)}</td>
            </tr>`;
        })
        .join("");
      return `
        <section class="course">
          <h3>${escapeHtml(group.course)} <em>${group.items.length}</em></h3>
          <table class="menu">
            <thead><tr><th></th><th>Recipe</th><th>Portion</th><th>Planned</th><th>Line cost</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </section>`;
    })
    .join("");

  const pendingHtml =
    pendingChecks.length === 0 && shortfalls.length === 0
      ? `<p class="empty">No pending approval tasks.</p>`
      : `<ul class="tasks">
          ${pendingChecks
            .map((chk) => {
              const tone = readinessTone(chk.status);
              const colors = statusColor(tone);
              return `<li>
                <span class="pill" style="background:${colors.bg};color:${colors.fg}">${escapeHtml(chk.status || colors.label)}</span>
                <div><strong>${escapeHtml(chk.label)}</strong><div class="meta">${escapeHtml(chk.detail || "")}</div></div>
              </li>`;
            })
            .join("")}
          ${shortfalls
            .slice(0, 12)
            .map((m) => {
              const required = Number(m.requiredQty) || 0;
              const onHand = Number(m.onHandStock) || 0;
              const shortage = Math.max(0, required - onHand);
              return `<li>
                <span class="pill" style="background:#fdf3e0;color:#b7791f">SHORTAGE</span>
                <div><strong>${escapeHtml(m.materialDescription || m.ingredientName)}</strong>
                <div class="meta">Need ${required} ${escapeHtml(m.recipeUom)} · on hand ${onHand} · short ${shortage}</div></div>
              </li>`;
            })
            .join("")}
        </ul>`;

  const readyHtml =
    (readiness?.checks ?? []).length === 0
      ? `<p class="empty">No readiness checks yet.</p>`
      : `<ul class="checks">
          ${(readiness?.checks ?? [])
            .map((chk) => {
              const tone = readinessTone(chk.status);
              const colors = statusColor(tone);
              return `<li>
                <span class="pill" style="background:${colors.bg};color:${colors.fg}">${escapeHtml(chk.status || colors.label)}</span>
                <div><strong>${escapeHtml(chk.label)}</strong><div class="meta">${escapeHtml(chk.detail || "")}</div></div>
              </li>`;
            })
            .join("")}
        </ul>`;

  const logoBlock = logoDataUri
    ? `<img class="brand-logo" src="${logoDataUri}" alt="SILA" />`
    : "";
  const fiveBlock = fiveLogoDataUri
    ? `<img class="five-logo" src="${fiveLogoDataUri}" alt="FIVE" />`
    : `<span class="five-fallback" aria-label="FIVE">FIVE ▶</span>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(event.eventCode)} Approval Package</title>
  <style>
    body { font-family: "Segoe UI", system-ui, sans-serif; color: #0f172a; margin: 0; background: #eef2f6; }
    .mail { max-width: 880px; margin: 24px auto; background: #fff; border: 1px solid #d5e0ea; border-radius: 14px; overflow: hidden; box-shadow: 0 8px 28px rgba(15,23,42,.08); }
    .brand { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 18px 22px; background: linear-gradient(180deg,#0b1f33 0%,#12355b 100%); color: #fff; }
    .brand-left { display: flex; align-items: center; gap: 14px; }
    .five-logo { height: 34px; width: auto; max-width: 168px; object-fit: contain; background: #fff; border-radius: 6px; padding: 6px 10px; display: block; }
    .five-fallback { display: inline-flex; align-items: center; height: 34px; padding: 0 10px; background: #fff; color: #000; font-weight: 800; letter-spacing: 0.08em; border-radius: 6px; }
    .brand-logo { height: 36px; width: auto; background: #fff; border-radius: 8px; padding: 4px 8px; }
    .brand h1 { margin: 0; font-size: 18px; letter-spacing: 0.02em; }
    .brand p { margin: 4px 0 0; font-size: 12px; opacity: .85; }
    .body { padding: 18px 22px 24px; }
    .meta-line { color: #475569; font-size: 13px; margin: 0 0 16px; line-height: 1.45; }
    h2 { margin: 18px 0 10px; font-size: 13px; letter-spacing: 0.06em; text-transform: uppercase; color: #64748b; }
    .kpis { display: grid; grid-template-columns: repeat(3, minmax(0,1fr)); gap: 10px; margin: 0 0 8px; }
    .kpi { border: 1px solid #dbe7f3; border-radius: 12px; padding: 10px 12px; background: #f8fbff; }
    .kpi span { display:block; font-size: 10px; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; color: #64748b; }
    .kpi strong { display:block; margin-top: 4px; font-size: 15px; color: #12355b; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .pnl { display: grid; grid-template-columns: repeat(4, minmax(0,1fr)); gap: 8px; }
    .pnl .kpi { background: #fff; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { padding: 8px 10px; border-bottom: 1px solid #eef2f7; text-align: left; vertical-align: middle; }
    th { font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; color: #64748b; background: #f8fbff; }
    td.num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .dish { font-weight: 700; color: #0f2744; }
    .meta { font-size: 11px; color: #64748b; margin-top: 2px; }
    .thumb { display: inline-grid; place-items: center; width: 42px; height: 42px; border-radius: 10px; background: linear-gradient(135deg,#dbeafe,#eff6ff); color: #1d4ed8; font-weight: 800; }
    .checks, .tasks { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
    .checks li, .tasks li { display: grid; grid-template-columns: auto 1fr; gap: 10px; align-items: start; padding: 8px 0; border-bottom: 1px solid #f1f5f9; }
    .pill { display: inline-flex; align-items: center; border-radius: 999px; padding: 3px 10px; font-size: 11px; font-weight: 800; letter-spacing: 0.03em; }
    .empty { color: #64748b; font-size: 13px; }
    section.course { border: 1px solid #e2eef8; border-radius: 10px; margin-bottom: 10px; background: #fcfdff; overflow: hidden; }
    section.course h3 { margin: 0; padding: 10px 12px; font-size: 14px; font-weight: 700; color: #12355b; display: flex; justify-content: space-between; background: #f7fbff; border-bottom: 1px solid #e2eef8; }
    section.course h3 em { font-style: normal; font-size: 11px; background: #eef4ff; border-radius: 999px; padding: 2px 8px; color: #35506b; }
    .footer { margin-top: 18px; padding-top: 12px; border-top: 1px solid #e2e8f0; font-size: 11px; color: #64748b; }
    @media print { body { background: #fff; } .mail { box-shadow: none; border: 0; margin: 0; max-width: none; } }
  </style>
</head>
<body>
  <div class="mail">
    <header class="brand">
      <div class="brand-left">
        ${fiveBlock}
        ${logoBlock}
        <div>
          <h1>Event Approval Package</h1>
          <p>SILA Culinary Intelligence · Confidential</p>
        </div>
      </div>
      <div style="text-align:right;font-size:12px;opacity:.9">
        <div>${escapeHtml(event.eventCode)}</div>
        <div>${escapeHtml(event.status || "")}</div>
      </div>
    </header>
    <div class="body">
      <p class="meta-line">
        ${escapeHtml(event.name)} · ${escapeHtml(event.venueName || "—")} · Guests ${event.planningGuests}
        · ${escapeHtml(mealPeriod || event.eventCategory || "Meal n/a")}
        · Chef ${escapeHtml(event.responsibleChef || "—")}
        · ${escapeHtml(event.startDateUtc ? event.startDateUtc.slice(0, 10) : "—")}
      </p>

      <h2>Financial summary</h2>
      <div class="kpis">
        <div class="kpi"><span>Overall budget</span><strong>${escapeHtml(moneyOrDash(fin.budget, cur, true))}</strong></div>
        <div class="kpi"><span>Food cost</span><strong>${escapeHtml(moneyOrDash(fin.foodCost, cur, event.costVisible))}</strong></div>
        <div class="kpi"><span>Ingredient cost</span><strong>${escapeHtml(moneyOrDash(fin.ingredientCost, cur, event.costVisible))}</strong></div>
      </div>

      <h2>P&amp;L snapshot</h2>
      <div class="pnl">
        <div class="kpi"><span>Revenue</span><strong>${escapeHtml(moneyOrDash(fin.revenue, cur, event.costVisible))}</strong></div>
        <div class="kpi"><span>Menu cost</span><strong>${escapeHtml(moneyOrDash(fin.foodCost, cur, event.costVisible))}</strong></div>
        <div class="kpi"><span>Margin</span><strong>${fin.marginPct == null || !event.costVisible ? "—" : `${fin.marginPct.toFixed(1)}%`}</strong></div>
        <div class="kpi"><span>Profit</span><strong>${escapeHtml(moneyOrDash(fin.profit, cur, event.costVisible))}</strong></div>
      </div>

      <h2>Readiness</h2>
      ${readyHtml}

      <h2>Pending tasks</h2>
      ${pendingHtml}

      <h2>Consolidated menu</h2>
      ${menuHtml || `<p class="empty">No menu lines selected.</p>`}

      <div class="footer">Generated by SILA for FIVE hospitality approval · ${escapeHtml(event.eventCode)}</div>
    </div>
  </div>
</body>
</html>`;
}

export async function downloadApprovalPackageHtml(args: {
  event: SilaCulinaryEvent;
  mealPeriod?: string | null;
  materials: SilaCulinaryMaterialPreviewLine[];
  readiness: SilaCulinaryEventReadiness | null;
  simulation?: SilaCulinaryEventSimulationResult | null;
}): Promise<void> {
  const toDataUri = async (url: string): Promise<string | null> => {
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      return await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
      });
    } catch {
      return null;
    }
  };
  const [logoDataUri, fiveLogoDataUri] = await Promise.all([
    toDataUri(silaLogoUrl),
    toDataUri(fiveLogoUrl),
  ]);
  const html = buildApprovalPackageHtml({ ...args, logoDataUri, fiveLogoDataUri });
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${args.event.eventCode}_approval_package.html`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

interface CulinaryEventApprovalPackagePanelProps {
  event: SilaCulinaryEvent;
  mealPeriod?: string | null;
  materials: SilaCulinaryMaterialPreviewLine[];
  readiness: SilaCulinaryEventReadiness | null;
  simulation?: SilaCulinaryEventSimulationResult | null;
  onPrint: () => void;
  onDownload: () => void;
}

const CulinaryEventApprovalPackagePanel: React.FC<CulinaryEventApprovalPackagePanelProps> = ({
  event,
  mealPeriod,
  materials,
  readiness,
  simulation,
  onPrint,
  onDownload,
}) => {
  const lines = event.primaryMenu?.lines ?? [];
  const courses = useMemo(() => groupMenuByCourse(lines), [lines]);
  const [openCourses, setOpenCourses] = useState<Record<string, boolean>>({});
  const expandAllCourses = () => {
    const next: Record<string, boolean> = {};
    for (const group of courses) next[group.course] = true;
    setOpenCourses(next);
  };
  const shortfalls = useMemo(
    () =>
      materials.filter((m) => m.onHandStock != null && Number(m.requiredQty) > Number(m.onHandStock)),
    [materials],
  );
  const pendingChecks = useMemo(
    () => (readiness?.checks ?? []).filter((c) => readinessTone(c.status) !== "passed"),
    [readiness],
  );
  const fin = useMemo(() => buildFinancials(event, simulation), [event, simulation]);

  return (
    <section className="aep-print-package aep-approval-mail" data-testid="event-approval-package" id="event-approval-print">
      <header className="aep-approval-mail__brand">
        <div className="aep-approval-mail__brand-left">
          <img src={fiveLogoUrl} alt="FIVE" className="aep-five-logo" />
          <img src={silaLogoUrl} alt="SILA" className="aep-approval-mail__logo" />
          <div>
            <h3>Event Approval Package</h3>
            <p>SILA Culinary Intelligence · Confidential</p>
          </div>
        </div>
        <div className="aep-panel__actions aep-print-package__actions">
          <button
            type="button"
            className="sila-btn sila-btn--sm sila-btn--secondary"
            onClick={() => {
              expandAllCourses();
              window.setTimeout(() => onPrint(), 50);
            }}
          >
            Print / PDF
          </button>
          <button type="button" className="sila-btn sila-btn--sm sila-btn--primary" onClick={onDownload}>
            Download for mail
          </button>
        </div>
      </header>

      <p className="aep-print-package__meta">
        {event.eventCode} · {event.name} · {event.venueName || "—"} · Guests {event.planningGuests}
        {" · "}
        {mealPeriod || event.eventCategory || "Meal n/a"}
        {" · "}
        Chef {event.responsibleChef || "—"}
        {" · "}
        {event.startDateUtc ? event.startDateUtc.slice(0, 10) : "—"}
      </p>

      <section className="aep-approval-section" aria-label="Financial summary">
        <h4>Financial summary</h4>
        <div className="aep-approval-kpis aep-approval-kpis--finance">
          <div className="aep-approval-kpi">
            <span>Overall budget</span>
            <strong>{moneyOrDash(fin.budget, event.currency, true)}</strong>
          </div>
          <div className="aep-approval-kpi aep-approval-kpi--mint">
            <span>Food cost</span>
            <strong>{moneyOrDash(fin.foodCost, event.currency, event.costVisible)}</strong>
          </div>
          <div className="aep-approval-kpi aep-approval-kpi--sky">
            <span>Ingredient cost</span>
            <strong>{moneyOrDash(fin.ingredientCost, event.currency, event.costVisible)}</strong>
          </div>
        </div>
      </section>

      <section className="aep-approval-section" aria-label="P and L">
        <h4>P&amp;L snapshot</h4>
        <div className="aep-approval-kpis aep-approval-kpis--pnl">
          <div className="aep-approval-kpi">
            <span>Revenue</span>
            <strong>{moneyOrDash(fin.revenue, event.currency, event.costVisible)}</strong>
          </div>
          <div className="aep-approval-kpi">
            <span>Menu cost</span>
            <strong>{moneyOrDash(fin.foodCost, event.currency, event.costVisible)}</strong>
          </div>
          <div className="aep-approval-kpi">
            <span>Margin</span>
            <strong>{fin.marginPct == null || !event.costVisible ? "—" : `${fin.marginPct.toFixed(1)}%`}</strong>
          </div>
          <div className="aep-approval-kpi aep-approval-kpi--mint">
            <span>Profit</span>
            <strong>{moneyOrDash(fin.profit, event.currency, event.costVisible)}</strong>
          </div>
        </div>
      </section>

      <div className="aep-review-grid aep-approval-grid">
        <section className="aep-approval-col" aria-label="Readiness">
          <header className="aep-approval-col__head">
            <h4>Readiness</h4>
            {readiness ? (
              <span className={`cs2-badge ${readiness.readyForApproval ? "cs2-badge--live" : "cs2-badge--warn"}`}>
                {readiness.passedCount} Pass · {readiness.warningCount} Warn · {readiness.blockedCount} Block
              </span>
            ) : null}
          </header>
          {(readiness?.checks ?? []).length === 0 ? (
            <p className="aep-empty">No readiness checks yet.</p>
          ) : (
            <ul className="aep-approval-checks">
              {(readiness?.checks ?? []).map((chk) => {
                const tone = readinessTone(chk.status);
                return (
                  <li key={chk.checkCode} className={`aep-approval-check aep-approval-check--${tone}`}>
                    <span className={`aep-status-pill aep-status-pill--${tone}`}>{chk.status}</span>
                    <div>
                      <strong>{chk.label}</strong>
                      {chk.detail ? <p>{chk.detail}</p> : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="aep-approval-col" aria-label="Pending tasks">
          <header className="aep-approval-col__head">
            <h4>Pending tasks</h4>
            <span className={`cs2-badge ${(pendingChecks.length + shortfalls.length) ? "cs2-badge--warn" : "cs2-badge--live"}`}>
              {pendingChecks.length + shortfalls.length} open
            </span>
          </header>
          {pendingChecks.length === 0 && shortfalls.length === 0 ? (
            <p className="aep-empty">No pending approval tasks.</p>
          ) : (
            <ul className="aep-approval-checks">
              {pendingChecks.map((chk) => {
                const tone = readinessTone(chk.status);
                return (
                  <li key={chk.checkCode} className={`aep-approval-check aep-approval-check--${tone}`}>
                    <span className={`aep-status-pill aep-status-pill--${tone}`}>{chk.status}</span>
                    <div>
                      <strong>{chk.label}</strong>
                      {chk.detail ? <p>{chk.detail}</p> : null}
                    </div>
                  </li>
                );
              })}
              {shortfalls.slice(0, 8).map((m, idx) => {
                const required = Number(m.requiredQty) || 0;
                const onHand = Number(m.onHandStock) || 0;
                const shortage = Math.max(0, required - onHand);
                return (
                  <li key={`${m.materialCode || m.ingredientName}-${idx}`} className="aep-approval-check aep-approval-check--warning">
                    <span className="aep-status-pill aep-status-pill--warning">SHORTAGE</span>
                    <div>
                      <strong>{m.materialDescription || m.ingredientName}</strong>
                      <p>
                        Need {required} {m.recipeUom} · on hand {onHand} · short {shortage}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <section className="aep-approval-section aep-approval-section--menu" aria-label="Consolidated menu">
        <header className="aep-approval-col__head">
          <h4>Consolidated menu</h4>
          <span className="cs2-badge cs2-badge--indigo">{lines.length} dishes</span>
        </header>
        {courses.length === 0 ? (
          <p className="aep-empty">No menu lines selected.</p>
        ) : (
          <div className="aep-approval-menu">
            {courses.map((group) => {
              const open = Boolean(openCourses[group.course]);
              return (
                <div key={group.course} className={`aep-approval-course${open ? " is-open" : " is-collapsed"}`}>
                  <button
                    type="button"
                    className="aep-approval-course__toggle"
                    aria-expanded={open}
                    onClick={() => setOpenCourses((prev) => ({ ...prev, [group.course]: !open }))}
                  >
                    {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    <strong>{group.course}</strong>
                    <span>{group.items.length}</span>
                  </button>
                  {open ? (
                    <ul className="aep-approval-list">
                      {group.items.map((line) => (
                        <li key={line.id} className="aep-approval-dish">
                          <div className="aep-approval-dish__media">
                            <SilaRecipePicture
                              recipeId={line.recipeId}
                              hasPicture={Boolean(line.recipeId)}
                              placeholderTitle={line.dishName}
                              placeholderCategory={line.courseName}
                              variant="catalog"
                              locked
                            />
                          </div>
                          <div className="aep-approval-dish__body">
                            <div className="aep-approval-dish__top">
                              <strong title={line.dishName}>{line.dishName}</strong>
                              <span className="aep-approval-dish__cost">
                                {line.costVisible && line.estimatedLineCost != null
                                  ? formatEventMoney(line.estimatedLineCost, event.currency)
                                  : "—"}
                              </span>
                            </div>
                            <div className="aep-approval-dish__meta">
                              <span>
                                {line.portionSize} {line.portionUom}
                              </span>
                              <span>Planned {line.plannedPortions}</span>
                              <span>
                                {line.recipeCode
                                  ? `${line.recipeCode}${line.recipeVersion != null ? ` v${line.recipeVersion}` : ""}`
                                  : "Draft / unmapped"}
                              </span>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {shortfalls.length > 0 ? (
        <section className="aep-approval-section" aria-label="Procurement shortfall detail">
          <header className="aep-approval-col__head">
            <h4>Procurement shortfall detail</h4>
            <span className="cs2-badge cs2-badge--warn">{shortfalls.length} items</span>
          </header>
          <ul className="aep-approval-shortfall">
            {shortfalls.slice(0, 12).map((m, idx) => {
              const required = Number(m.requiredQty) || 0;
              const onHand = Number(m.onHandStock) || 0;
              const shortage = Math.max(0, required - onHand);
              return (
                <li key={`${m.materialCode || m.ingredientName}-d-${idx}`} className="aep-approval-short-row">
                  <MaterialThumb description={m.materialDescription || m.ingredientName} size={40} productClass="FOOD" />
                  <div className="aep-approval-short-row__body">
                    <div className="aep-approval-short-row__top">
                      <strong>{m.materialDescription || m.ingredientName}</strong>
                      <span className="aep-status-pill aep-status-pill--warning">SHORT</span>
                    </div>
                    <div className="aep-approval-short-row__qty">
                      <span>
                        Need {required} {m.recipeUom}
                      </span>
                      <span>
                        On hand {onHand} {m.baseUom || m.recipeUom}
                      </span>
                      <span className="aep-shortage">
                        Short {shortage} {m.recipeUom}
                      </span>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </section>
  );
};

export default CulinaryEventApprovalPackagePanel;
