import React, { useEffect, useMemo, useState } from "react";
import { Download, FileSpreadsheet, FileText, Play, Printer, Sparkles } from "lucide-react";
import { EmptyState, Loader, toastService } from "@vosox/shared-ui";
import { getMyLocations, type SilaLocation } from "../../../api/silaMe/silaInventoryApi";
import { downloadTableExcel, downloadTransfersExcel, saveBlob } from "../../../api/silaMe/silaReportsApi";
import { printPostingDocument } from "../shared/postingDocument";
import {
  MANDATORY_REPORTS,
  REPORT_DATASETS,
  datasetOf,
  filterRows,
  loadStockRows,
  toCsv,
  type MandatoryReport,
  type ReportColumn,
  type ReportDataset,
  type ReportDatasetKey,
  type ReportRow,
} from "./silaReportCatalog";
import "./SilaInventoryReports.css";

const PREVIEW_LIMIT = 300;

const today = (): string => new Date().toISOString().slice(0, 10);
const monthStart = (): string => `${today().slice(0, 8)}01`;

const formatCell = (value: ReportRow[string], numeric?: boolean): string => {
  if (value == null || value === "") return "";
  if (numeric && typeof value === "number") return value.toLocaleString(undefined, { maximumFractionDigits: 3 });
  return String(value);
};

interface ActiveReport {
  title: string;
  dataset: ReportDataset;
  columns: ReportColumn[];
  rows: ReportRow[];
  ranOn: string;
}

/** Reports box: the mandatory inventory reports and a builder for custom reports, exportable to Excel or CSV. */
const SilaInventoryReports: React.FC = () => {
  const [locations, setLocations] = useState<SilaLocation[]>([]);
  const [locationId, setLocationId] = useState("");
  const [from, setFrom] = useState(monthStart());
  const [to, setTo] = useState(today());
  const [running, setRunning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState<ActiveReport | null>(null);
  const [text, setText] = useState("");

  const [customDataset, setCustomDataset] = useState<ReportDatasetKey>("stock");
  const [customColumns, setCustomColumns] = useState<string[]>(() => datasetOf("stock").columns.map((column) => column.key));

  useEffect(() => {
    getMyLocations()
      .then((data) => setLocations(data.filter((location) => location.locationType !== "VENUE")))
      .catch(() => setLocations([]));
  }, []);

  const customDef = datasetOf(customDataset);
  useEffect(() => {
    setCustomColumns(datasetOf(customDataset).columns.map((column) => column.key));
  }, [customDataset]);

  const locationName = locations.find((location) => location.id === locationId)?.locationName ?? "All my locations";

  const run = async (id: string, title: string, dataset: ReportDataset, columnKeys: string[] | undefined, options: { health?: string; sortKey?: string } = {}) => {
    setRunning(id);
    setError(null);
    try {
      const params = { locationId, from, to };
      let rows: ReportRow[];
      if (dataset.key === "stock" && options.health) {
        const loaded = await loadStockRows(params, options.health);
        const all = await dataset.load(params);
        const codes = new Set(loaded.map((row) => row.materialCode));
        rows = all.filter((row) => codes.has(String(row.materialCode)));
      } else {
        rows = await dataset.load(params);
      }
      if (options.sortKey) {
        const key = options.sortKey;
        rows = [...rows].sort((a, b) => String(a[key] ?? "").localeCompare(String(b[key] ?? "")));
      }
      const columns = columnKeys && columnKeys.length > 0 ? columnKeys.map((key) => dataset.columns.find((column) => column.key === key)).filter((column): column is ReportColumn => Boolean(column)) : dataset.columns;
      setActive({ title, dataset, columns, rows, ranOn: new Date().toLocaleString() });
      setText("");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not run the report.");
    } finally {
      setRunning(null);
    }
  };

  const runMandatory = (report: MandatoryReport) =>
    run(report.key, report.title, datasetOf(report.dataset), report.columns, { health: report.stockHealth, sortKey: report.sortKey });

  const runCustom = () => {
    if (customColumns.length === 0) {
      toastService.error("Pick at least one column.");
      return;
    }
    return run("custom", `Custom report - ${customDef.label}`, customDef, customColumns);
  };

  const shown = useMemo(() => (active ? filterRows(active.columns, active.rows, text) : []), [active, text]);

  const subtitle = (): string => `${locationName}${active?.dataset.usesDates ? ` | ${from} to ${to}` : ""} | ${shown.length} rows`;

  const exportExcel = async () => {
    if (!active) return;
    try {
      if (active.dataset.key === "transfers" && !text.trim()) {
        await downloadTransfersExcel({ fromDate: from, toDate: to, fromLocationId: undefined });
        return;
      }
      await downloadTableExcel(
        {
          title: active.title,
          subtitle: subtitle(),
          sheetName: active.title.slice(0, 28),
          columns: active.columns.map((column) => column.label),
          rows: shown.map((row) => active.columns.map((column) => row[column.key] ?? null)),
        },
        `${active.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-${today()}.xlsx`,
      );
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Could not build the Excel file.");
    }
  };

  const exportCsv = () => {
    if (!active) return;
    saveBlob(new Blob([`\uFEFF${toCsv(active.columns, shown)}`], { type: "text/csv;charset=utf-8" }), `${active.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-${today()}.csv`);
  };

  const print = () => {
    if (!active) return;
    try {
      printPostingDocument({
        title: active.title,
        number: today(),
        meta: [
          ["Location", locationName],
          ...(active.dataset.usesDates ? ([["Period", `${from} to ${to}`]] as Array<[string, string]>) : []),
          ["Rows", String(shown.length)],
          ["Run on", active.ranOn],
        ],
        columns: active.columns.map((column) => ({ title: column.label, align: column.numeric ? ("right" as const) : undefined })),
        lines: shown.slice(0, 2000).map((row) => active.columns.map((column) => formatCell(row[column.key], column.numeric))),
      });
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Could not print the report.");
    }
  };

  const toggleColumn = (key: string) =>
    setCustomColumns((current) => (current.includes(key) ? current.filter((item) => item !== key) : [...current, key]));

  return (
    <div className="irep" data-testid="inventory-reports">
      <section className="lic-card irep__scope">
        <div className="irep__field">
          <label htmlFor="irep-location">Location</label>
          <select id="irep-location" className="sila-select" value={locationId} onChange={(event) => setLocationId(event.target.value)}>
            <option value="">All my locations</option>
            {locations.map((location) => (
              <option key={location.id} value={location.id}>{location.locationCode} · {location.locationName}</option>
            ))}
          </select>
        </div>
        <div className="irep__field">
          <label htmlFor="irep-from">From</label>
          <input id="irep-from" type="date" className="sila-input" value={from} max={to} onChange={(event) => setFrom(event.target.value)} />
        </div>
        <div className="irep__field">
          <label htmlFor="irep-to">To</label>
          <input id="irep-to" type="date" className="sila-input" value={to} min={from} onChange={(event) => setTo(event.target.value)} />
        </div>
        <p className="irep__note">Dates apply to movement-based reports. Stock reports show the current position.</p>
      </section>

      <section aria-label="Mandatory reports">
        <h2 className="irep__h">Mandatory reports</h2>
        <div className="irep__grid">
          {MANDATORY_REPORTS.map((report) => (
            <button key={report.key} type="button" className={`irep__card${active && running === null && active.title === report.title ? " is-on" : ""}`} disabled={running !== null} onClick={() => void runMandatory(report)}>
              <span className="irep__icon"><FileText size={17} /></span>
              <strong>{report.title}</strong>
              <span>{report.description}</span>
              <span className="irep__run">{running === report.key ? "Running..." : <><Play size={12} /> Run</>}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="lic-card irep__custom" aria-label="Custom report">
        <h2 className="irep__h"><Sparkles size={15} /> Custom report</h2>
        <div className="irep__builder">
          <div className="irep__field">
            <label htmlFor="irep-dataset">Data</label>
            <select id="irep-dataset" className="sila-select" value={customDataset} onChange={(event) => setCustomDataset(event.target.value as ReportDatasetKey)}>
              {REPORT_DATASETS.map((dataset) => (
                <option key={dataset.key} value={dataset.key}>{dataset.label}</option>
              ))}
            </select>
            <span className="irep__hint">{customDef.description}</span>
          </div>
          <fieldset className="irep__columns">
            <legend>Columns</legend>
            {customDef.columns.map((column) => (
              <label key={column.key} className={customColumns.includes(column.key) ? "is-on" : ""}>
                <input type="checkbox" checked={customColumns.includes(column.key)} onChange={() => toggleColumn(column.key)} /> {column.label}
              </label>
            ))}
          </fieldset>
          <button type="button" className="lic-btn lic-btn--primary" disabled={running !== null} onClick={() => void runCustom()}>
            <Play size={15} /> {running === "custom" ? "Running..." : "Run custom report"}
          </button>
        </div>
      </section>

      {error && <div className="sila-alert sila-alert--danger" role="alert">{error}</div>}
      {running !== null && <Loader size={22} message="Building the report..." />}

      {active && running === null && (
        <section className="lic-card irep__result" aria-label="Report result">
          <header className="irep__result-head">
            <div>
              <h2>{active.title}</h2>
              <p>{subtitle()} · run {active.ranOn}</p>
            </div>
            <div className="irep__tools">
              <input className="sila-input" placeholder="Filter rows" aria-label="Filter rows" value={text} onChange={(event) => setText(event.target.value)} />
              <button type="button" className="pda__btn" title="Print" aria-label="Print" onClick={print}><Printer size={16} /></button>
              <button type="button" className="pda__btn" title="Download CSV" aria-label="Download CSV" onClick={exportCsv}><Download size={16} /></button>
              <button type="button" className="lic-btn lic-btn--green" onClick={() => void exportExcel()}><FileSpreadsheet size={15} /> Excel</button>
            </div>
          </header>
          {shown.length === 0 ? (
            <EmptyState title="No rows" description="Nothing matches this report for the chosen location and dates." />
          ) : (
            <div className="irep__table">
              <table>
                <thead>
                  <tr>{active.columns.map((column) => <th key={column.key} className={column.numeric ? "is-num" : ""}>{column.label}</th>)}</tr>
                </thead>
                <tbody>
                  {shown.slice(0, PREVIEW_LIMIT).map((row, index) => (
                    <tr key={index}>
                      {active.columns.map((column) => <td key={column.key} className={column.numeric ? "is-num" : ""}>{formatCell(row[column.key], column.numeric)}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
              {shown.length > PREVIEW_LIMIT && <p className="irep__more">Showing the first {PREVIEW_LIMIT} of {shown.length} rows. Excel and CSV contain every row.</p>}
            </div>
          )}
        </section>
      )}
    </div>
  );
};

export default SilaInventoryReports;
