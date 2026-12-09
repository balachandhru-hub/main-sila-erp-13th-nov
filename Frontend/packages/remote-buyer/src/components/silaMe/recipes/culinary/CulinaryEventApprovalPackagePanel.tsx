import React, { useMemo } from "react";
import type {
  SilaCulinaryEvent,
  SilaCulinaryEventReadiness,
  SilaCulinaryMaterialPreviewLine,
  SilaCulinaryMenuLine,
} from "../../../../api/silaMe/silaCulinaryEventMenuApi";
import { formatEventMoney } from "./culinaryEventMenuHelpers";
import MaterialThumb from "../../shared/MaterialThumb";
import SilaRecipePicture from "../SilaRecipePicture";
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

export function buildApprovalPackageHtml(args: {
  event: SilaCulinaryEvent;
  mealPeriod?: string | null;
  materials: SilaCulinaryMaterialPreviewLine[];
  readiness: SilaCulinaryEventReadiness | null;
}): string {
  const { event, mealPeriod, materials, readiness } = args;
  const lines = event.primaryMenu?.lines ?? [];
  const courses = groupMenuByCourse(lines);
  const shortfalls = materials.filter(
    (m) => m.onHandStock != null && Number(m.requiredQty) > Number(m.onHandStock),
  );
  const foodCost = formatEventMoney(event.totalEstimatedMenuCost, event.currency);

  const menuHtml = courses
    .map((group) => {
      const rows = group.items
        .map((line) => {
          const cost =
            line.costVisible && line.estimatedLineCost != null
              ? formatEventMoney(line.estimatedLineCost, event.currency)
              : "—";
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
        <h3 class="course">${escapeHtml(group.course)} <em>${group.items.length}</em></h3>
        <table class="menu">
          <thead><tr><th></th><th>Recipe</th><th>Portion</th><th>Planned</th><th>Line cost</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>`;
    })
    .join("");

  const shortHtml =
    shortfalls.length === 0
      ? `<p class="empty">No procurement shortfall on the current kitchen snapshot.</p>`
      : `<table class="short">
          <thead><tr><th>Ingredient</th><th>Required</th><th>On hand</th><th>Shortage</th></tr></thead>
          <tbody>
            ${shortfalls
              .slice(0, 40)
              .map((m) => {
                const required = Number(m.requiredQty) || 0;
                const onHand = Number(m.onHandStock) || 0;
                const shortage = Math.max(0, required - onHand);
                return `<tr>
                  <td>
                    <div class="dish">${escapeHtml(m.materialDescription || m.ingredientName)}</div>
                    <div class="meta">${escapeHtml(m.materialCode || "Unmapped")} · ${escapeHtml(m.dishName)}</div>
                  </td>
                  <td class="num">${required} ${escapeHtml(m.recipeUom)}</td>
                  <td class="num">${onHand} ${escapeHtml(m.baseUom || m.recipeUom)}</td>
                  <td class="num shortage">${shortage} ${escapeHtml(m.recipeUom)}</td>
                </tr>`;
              })
              .join("")}
          </tbody>
        </table>`;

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
                <div>
                  <strong>${escapeHtml(chk.label)}</strong>
                  <div class="meta">${escapeHtml(chk.detail || "")}</div>
                </div>
              </li>`;
            })
            .join("")}
        </ul>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(event.eventCode)} Approval Package</title>
  <style>
    body { font-family: "Segoe UI", system-ui, sans-serif; color: #0f172a; margin: 24px; background: #f8fafc; }
    h1 { margin: 0 0 4px; font-size: 22px; }
    h2 { margin: 0 0 10px; font-size: 15px; letter-spacing: 0.04em; text-transform: uppercase; color: #64748b; }
    h3.course { margin: 16px 0 8px; font-size: 14px; color: #12355b; display: flex; gap: 8px; align-items: center; }
    h3.course em { font-style: normal; font-size: 11px; background: #eef4ff; color: #35506b; border-radius: 999px; padding: 2px 8px; }
    .card { background: #fff; border: 1px solid #dbe7f3; border-radius: 14px; padding: 16px; margin-bottom: 14px; }
    .meta-line { color: #475569; font-size: 13px; margin: 0 0 12px; }
    .grid { display: grid; grid-template-columns: 1.35fr 0.9fr; gap: 14px; }
    @media (max-width: 900px) { .grid { grid-template-columns: 1fr; } }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { padding: 8px 10px; border-bottom: 1px solid #eef2f7; text-align: left; vertical-align: middle; }
    th { font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; color: #64748b; background: #f8fbff; }
    td.num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    td.shortage { color: #b45309; font-weight: 700; }
    .dish { font-weight: 700; color: #0f2744; }
    .meta { font-size: 11px; color: #64748b; margin-top: 2px; }
    .thumb { display: inline-grid; place-items: center; width: 42px; height: 42px; border-radius: 10px; background: linear-gradient(135deg,#dbeafe,#eff6ff); color: #1d4ed8; font-weight: 800; }
    .checks { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
    .checks li { display: grid; grid-template-columns: auto 1fr; gap: 10px; align-items: start; padding: 8px 0; border-bottom: 1px solid #f1f5f9; }
    .pill { display: inline-flex; align-items: center; border-radius: 999px; padding: 3px 10px; font-size: 11px; font-weight: 800; letter-spacing: 0.03em; }
    .empty { color: #64748b; font-size: 13px; }
    .kpis { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 12px; }
    .kpi { background: #f8fbff; border: 1px solid #dbe7f3; border-radius: 10px; padding: 8px 10px; min-width: 110px; }
    .kpi span { display: block; font-size: 10px; text-transform: uppercase; color: #64748b; font-weight: 700; }
    .kpi strong { font-size: 14px; color: #12355b; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Consolidated Approval Package</h1>
    <p class="meta-line">
      ${escapeHtml(event.eventCode)} · ${escapeHtml(event.name)} · ${escapeHtml(event.venueName || "—")} ·
      Guests ${event.planningGuests} · ${escapeHtml(mealPeriod || event.eventCategory || "Meal n/a")} ·
      Chef ${escapeHtml(event.responsibleChef || "—")} · ${escapeHtml(foodCost)} food cost
    </p>
    <div class="kpis">
      <div class="kpi"><span>Menu lines</span><strong>${lines.length}</strong></div>
      <div class="kpi"><span>Shortfalls</span><strong>${shortfalls.length}</strong></div>
      <div class="kpi"><span>Readiness</span><strong>${readiness ? `${readiness.passedCount}P / ${readiness.warningCount}W / ${readiness.blockedCount}B` : "—"}</strong></div>
      <div class="kpi"><span>Food cost</span><strong>${escapeHtml(foodCost)}</strong></div>
    </div>
    <div class="grid">
      <section>
        <h2>Menu</h2>
        ${menuHtml || `<p class="empty">No menu lines selected.</p>`}
      </section>
      <section>
        <h2>Procurement shortfall</h2>
        ${shortHtml}
        <h2 style="margin-top:18px">Readiness</h2>
        ${readyHtml}
      </section>
    </div>
  </div>
</body>
</html>`;
}

export function downloadApprovalPackageHtml(args: {
  event: SilaCulinaryEvent;
  mealPeriod?: string | null;
  materials: SilaCulinaryMaterialPreviewLine[];
  readiness: SilaCulinaryEventReadiness | null;
}): void {
  const html = buildApprovalPackageHtml(args);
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
  onPrint: () => void;
  onDownload: () => void;
}

const CulinaryEventApprovalPackagePanel: React.FC<CulinaryEventApprovalPackagePanelProps> = ({
  event,
  mealPeriod,
  materials,
  readiness,
  onPrint,
  onDownload,
}) => {
  const lines = event.primaryMenu?.lines ?? [];
  const courses = useMemo(() => groupMenuByCourse(lines), [lines]);
  const shortfalls = useMemo(
    () =>
      materials.filter((m) => m.onHandStock != null && Number(m.requiredQty) > Number(m.onHandStock)),
    [materials],
  );

  return (
    <section className="aep-print-package" data-testid="event-approval-package" id="event-approval-print">
      <header className="aep-panel__head aep-print-package__head">
        <div>
          <h3>Consolidated Approval Package</h3>
          <p className="aep-print-package__meta">
            {event.eventCode} · {event.name} · {event.venueName || "—"} · Guests {event.planningGuests}
            {" · "}
            {mealPeriod || event.eventCategory || "Meal n/a"}
            {" · "}
            Chef {event.responsibleChef || "—"}
            {" · "}
            {formatEventMoney(event.totalEstimatedMenuCost, event.currency)} food cost
          </p>
        </div>
        <div className="aep-panel__actions aep-print-package__actions">
          <button type="button" className="sila-btn sila-btn--sm sila-btn--secondary" onClick={onPrint}>
            Print / PDF
          </button>
          <button type="button" className="sila-btn sila-btn--sm sila-btn--primary" onClick={onDownload}>
            Download for mail
          </button>
        </div>
      </header>

      <div className="aep-approval-kpis" aria-label="Approval package summary">
        <div className="aep-approval-kpi">
          <span>Menu lines</span>
          <strong>{lines.length}</strong>
        </div>
        <div className="aep-approval-kpi aep-approval-kpi--warn">
          <span>Shortfalls</span>
          <strong>{shortfalls.length}</strong>
        </div>
        <div className="aep-approval-kpi">
          <span>Readiness</span>
          <strong>
            {readiness
              ? `${readiness.passedCount}P · ${readiness.warningCount}W · ${readiness.blockedCount}B`
              : "—"}
          </strong>
        </div>
        <div className="aep-approval-kpi aep-approval-kpi--mint">
          <span>Food cost</span>
          <strong>{formatEventMoney(event.totalEstimatedMenuCost, event.currency)}</strong>
        </div>
      </div>

      <div className="aep-review-grid aep-approval-grid">
        <section className="aep-approval-col" aria-label="Menu">
          <header className="aep-approval-col__head">
            <h4>Menu</h4>
            <span className="cs2-badge cs2-badge--indigo">{lines.length} dishes</span>
          </header>
          {courses.length === 0 ? (
            <p className="aep-empty">No menu lines selected.</p>
          ) : (
            <div className="aep-approval-menu">
              {courses.map((group) => (
                <div key={group.course} className="aep-approval-course">
                  <div className="aep-approval-course__title">
                    <strong>{group.course}</strong>
                    <span>{group.items.length}</span>
                  </div>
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
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="aep-approval-side">
          <section className="aep-approval-col" aria-label="Procurement shortfall">
            <header className="aep-approval-col__head">
              <h4>Procurement shortfall</h4>
              <span className={`cs2-badge ${shortfalls.length ? "cs2-badge--warn" : "cs2-badge--live"}`}>
                {shortfalls.length} items
              </span>
            </header>
            {shortfalls.length === 0 ? (
              <p className="aep-empty">No external purchase shortfall on current kitchen stock.</p>
            ) : (
              <ul className="aep-approval-shortfall">
                {shortfalls.slice(0, 12).map((m, idx) => {
                  const required = Number(m.requiredQty) || 0;
                  const onHand = Number(m.onHandStock) || 0;
                  const shortage = Math.max(0, required - onHand);
                  return (
                    <li key={`${m.materialCode || m.ingredientName}-${idx}`} className="aep-approval-short-row">
                      <MaterialThumb
                        description={m.materialDescription || m.ingredientName}
                        size={40}
                        productClass="FOOD"
                      />
                      <div className="aep-approval-short-row__body">
                        <div className="aep-approval-short-row__top">
                          <strong>{m.materialDescription || m.ingredientName}</strong>
                          <span className="aep-status-pill aep-status-pill--warning">SHORT</span>
                        </div>
                        <div className="aep-approval-dish__meta">
                          <span>{m.materialCode || "Unmapped"}</span>
                          <span>{m.dishName}</span>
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
            )}
          </section>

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
        </div>
      </div>
    </section>
  );
};

export default CulinaryEventApprovalPackagePanel;
