import jsPDF from "jspdf";

/** A posted stock document (transfer, goods issue, adjustment, stock count) ready to print, save as PDF or send by mail. */
export interface PostingDocument {
  /** "Inter-Outlet Transfer", "Goods Issue", "Stock Adjustment", "Stock Count" */
  title: string;
  number: string;
  status?: string | null;
  /** Shown as the SAP posting block; the document number only exists once SAP accepted the posting. */
  sap?: { document?: string | null; movementType?: string | null; status?: string | null; postedOn?: string | null } | null;
  meta: Array<[string, string]>;
  columns: Array<{ title: string; weight?: number; align?: "right" }>;
  lines: string[][];
  totals?: Array<[string, string]>;
  notes?: Array<[string, string]>;
  timeline?: Array<[string, string]>;
  /** Signature boxes at the foot of the printout. */
  signatures?: string[];
  /** Mail recipient suggestions are not stored; the mail client asks for the address. */
  emailSubject?: string;
}

const escapeHtml = (value: string): string =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const documentFileName = (doc: PostingDocument, extension: string): string =>
  `${doc.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-${doc.number.replace(/[^a-z0-9]+/gi, "-")}.${extension}`;

const printedOn = (): string => new Date().toLocaleString();

export const postingHtml = (doc: PostingDocument): string => {
  const sap = doc.sap;
  const rows = doc.lines
    .map(
      (line, index) =>
        `<tr><td class="n">${index + 1}</td>${line
          .map((cell, i) => `<td${doc.columns[i]?.align === "right" ? ' class="r"' : ""}>${escapeHtml(cell)}</td>`)
          .join("")}</tr>`,
    )
    .join("");
  const head = doc.columns.map((column) => `<th${column.align === "right" ? ' class="r"' : ""}>${escapeHtml(column.title)}</th>`).join("");
  const block = (title: string, entries: Array<[string, string]> | undefined) =>
    entries && entries.length > 0
      ? `<h3>${escapeHtml(title)}</h3><dl>${entries.map(([k, v]) => `<div><dt>${escapeHtml(k)}</dt><dd>${escapeHtml(v || "-")}</dd></div>`).join("")}</dl>`
      : "";
  return `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(doc.title)} ${escapeHtml(doc.number)}</title>
<style>
*{box-sizing:border-box}body{font-family:Arial,Helvetica,sans-serif;color:#0f172a;margin:24px;font-size:12px}
header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #1d4ed8;padding-bottom:10px;margin-bottom:12px}
h1{margin:0;font-size:20px;color:#1d4ed8}h2{margin:2px 0 0;font-size:15px}h3{margin:14px 0 6px;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#475569}
.badge{display:inline-block;padding:3px 10px;border-radius:999px;background:#e0ecff;color:#1d4ed8;font-weight:700;font-size:11px}
.sap{margin:10px 0;padding:10px 12px;border:2px solid #15803d;border-radius:8px;background:#f0fdf4}
.sap strong{font-size:15px;color:#166534}.sap.pending{border-color:#b45309;background:#fffbeb}.sap.pending strong{color:#92400e}
dl{display:grid;grid-template-columns:repeat(3,1fr);gap:6px 14px;margin:0}dt{font-size:10px;color:#64748b;text-transform:uppercase;letter-spacing:.05em}dd{margin:0;font-weight:600}
table{width:100%;border-collapse:collapse;margin-top:6px}th,td{border:1px solid #cbd5e1;padding:5px 7px;text-align:left;vertical-align:top}
th{background:#eff4ff;font-size:10.5px;text-transform:uppercase;letter-spacing:.04em}td.n{width:28px;color:#64748b}.r{text-align:right}
.sign{display:flex;gap:28px;margin-top:44px}.sign div{flex:1;border-top:1px solid #0f172a;padding-top:4px;font-size:11px;color:#334155}
footer{margin-top:22px;font-size:10px;color:#64748b;border-top:1px solid #e2e8f0;padding-top:6px}
@media print{body{margin:10mm}}
</style></head><body>
<header><div><h1>SILA ME</h1><h2>${escapeHtml(doc.title)} ${escapeHtml(doc.number)}</h2></div><div>${doc.status ? `<span class="badge">${escapeHtml(doc.status)}</span>` : ""}</div></header>
${
  sap
    ? `<div class="sap${sap.document ? "" : " pending"}"><small>SAP POSTING</small><br><strong>${
        sap.document ? `Material document ${escapeHtml(sap.document)}` : escapeHtml(sap.status || "Not posted to SAP yet")
      }</strong>${sap.movementType ? ` &nbsp; Movement type ${escapeHtml(sap.movementType)}` : ""}${sap.postedOn ? ` &nbsp; Posted ${escapeHtml(sap.postedOn)}` : ""}</div>`
    : ""
}
<dl>${doc.meta.map(([k, v]) => `<div><dt>${escapeHtml(k)}</dt><dd>${escapeHtml(v || "-")}</dd></div>`).join("")}</dl>
<h3>Lines</h3>
<table><thead><tr><th>#</th>${head}</tr></thead><tbody>${rows}</tbody></table>
${block("Totals", doc.totals)}${block("Notes", doc.notes)}${block("History", doc.timeline)}
${doc.signatures && doc.signatures.length > 0 ? `<div class="sign">${doc.signatures.map((label) => `<div>${escapeHtml(label)}</div>`).join("")}</div>` : ""}
<footer>Printed from SILA ME on ${escapeHtml(printedOn())}</footer>
</body></html>`;
};

/** Opens the document in a print dialog (uses a hidden frame so pop-up blockers do not interfere). */
export const printPostingDocument = (doc: PostingDocument): void => {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  document.body.appendChild(frame);
  const target = frame.contentWindow;
  if (!target) {
    frame.remove();
    throw new Error("Could not open the print view.");
  }
  target.document.open();
  target.document.write(postingHtml(doc));
  target.document.close();
  const run = () => {
    target.focus();
    target.print();
    window.setTimeout(() => frame.remove(), 2000);
  };
  window.setTimeout(run, 250);
};

const MARGIN = 36;

/** Builds the PDF of the document (A4). */
export const buildPostingPdf = (doc: PostingDocument): jsPDF => {
  const pdf = new jsPDF({ unit: "pt", format: "a4" });
  const width = pdf.internal.pageSize.getWidth();
  const height = pdf.internal.pageSize.getHeight();
  const inner = width - MARGIN * 2;
  let y = MARGIN;

  const ensure = (needed: number) => {
    if (y + needed > height - MARGIN) {
      pdf.addPage();
      y = MARGIN;
    }
  };

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(18);
  pdf.setTextColor(29, 78, 216);
  pdf.text("SILA ME", MARGIN, y + 14);
  pdf.setFontSize(13);
  pdf.setTextColor(15, 23, 42);
  pdf.text(`${doc.title} ${doc.number}`, MARGIN, y + 32);
  if (doc.status) {
    pdf.setFontSize(10);
    pdf.text(doc.status, width - MARGIN, y + 14, { align: "right" });
  }
  y += 42;
  pdf.setDrawColor(29, 78, 216);
  pdf.setLineWidth(2);
  pdf.line(MARGIN, y, width - MARGIN, y);
  y += 14;

  if (doc.sap) {
    const posted = !!doc.sap.document;
    pdf.setDrawColor(posted ? 21 : 180, posted ? 128 : 83, posted ? 61 : 9);
    pdf.setLineWidth(1.2);
    pdf.roundedRect(MARGIN, y, inner, 40, 4, 4);
    pdf.setFontSize(8);
    pdf.setFont("helvetica", "bold");
    pdf.setTextColor(100, 116, 139);
    pdf.text("SAP POSTING", MARGIN + 8, y + 11);
    pdf.setFontSize(12);
    pdf.setTextColor(15, 23, 42);
    pdf.text(posted ? `Material document ${doc.sap.document}` : doc.sap.status || "Not posted to SAP yet", MARGIN + 8, y + 27);
    const extra = [doc.sap.movementType ? `Movement type ${doc.sap.movementType}` : "", doc.sap.postedOn ? `Posted ${doc.sap.postedOn}` : ""].filter(Boolean).join("   ");
    if (extra) {
      pdf.setFontSize(9);
      pdf.setFont("helvetica", "normal");
      pdf.text(extra, width - MARGIN - 8, y + 27, { align: "right" });
    }
    y += 52;
  }

  const pairs = (entries: Array<[string, string]>, columns: number) => {
    const cell = inner / columns;
    for (let i = 0; i < entries.length; i += columns) {
      ensure(30);
      entries.slice(i, i + columns).forEach(([label, value], index) => {
        const x = MARGIN + index * cell;
        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(7.5);
        pdf.setTextColor(100, 116, 139);
        pdf.text(label.toUpperCase(), x, y);
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(9.5);
        pdf.setTextColor(15, 23, 42);
        pdf.text(pdf.splitTextToSize(value || "-", cell - 8).slice(0, 2), x, y + 11);
      });
      y += 30;
    }
  };

  pairs(doc.meta, 3);
  y += 4;

  const heading = (text: string) => {
    ensure(26);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(9);
    pdf.setTextColor(71, 85, 105);
    pdf.text(text.toUpperCase(), MARGIN, y + 10);
    y += 16;
  };

  heading("Lines");
  const numberWidth = 22;
  const totalWeight = doc.columns.reduce((sum, column) => sum + (column.weight ?? 1), 0);
  const widths = doc.columns.map((column) => ((inner - numberWidth) * (column.weight ?? 1)) / totalWeight);
  const header = () => {
    pdf.setFillColor(239, 244, 255);
    pdf.rect(MARGIN, y, inner, 16, "F");
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(8);
    pdf.setTextColor(15, 23, 42);
    pdf.text("#", MARGIN + 4, y + 11);
    let x = MARGIN + numberWidth;
    doc.columns.forEach((column, index) => {
      if (column.align === "right") pdf.text(column.title, x + widths[index] - 4, y + 11, { align: "right" });
      else pdf.text(column.title, x + 4, y + 11);
      x += widths[index];
    });
    y += 16;
  };
  header();
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8.5);
  doc.lines.forEach((line, rowIndex) => {
    const wrapped = line.map((cell, index) => pdf.splitTextToSize(cell || "", widths[index] - 8) as string[]);
    const rowHeight = Math.max(...wrapped.map((parts) => parts.length), 1) * 10.5 + 5;
    if (y + rowHeight > height - MARGIN) {
      pdf.addPage();
      y = MARGIN;
      header();
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(8.5);
    }
    pdf.setTextColor(100, 116, 139);
    pdf.text(String(rowIndex + 1), MARGIN + 4, y + 10);
    pdf.setTextColor(15, 23, 42);
    let x = MARGIN + numberWidth;
    wrapped.forEach((parts, index) => {
      if (doc.columns[index]?.align === "right") pdf.text(parts, x + widths[index] - 4, y + 10, { align: "right" });
      else pdf.text(parts, x + 4, y + 10);
      x += widths[index];
    });
    y += rowHeight;
    pdf.setDrawColor(226, 232, 240);
    pdf.setLineWidth(0.5);
    pdf.line(MARGIN, y - 2, width - MARGIN, y - 2);
  });
  y += 8;

  const section = (title: string, entries: Array<[string, string]> | undefined, columns: number) => {
    if (!entries || entries.length === 0) return;
    heading(title);
    pairs(entries, columns);
  };
  section("Totals", doc.totals, 3);
  section("Notes", doc.notes, 1);
  section("History", doc.timeline, 2);

  if (doc.signatures && doc.signatures.length > 0) {
    ensure(70);
    y += 34;
    const cell = inner / doc.signatures.length;
    pdf.setDrawColor(15, 23, 42);
    pdf.setLineWidth(0.8);
    doc.signatures.forEach((label, index) => {
      const x = MARGIN + index * cell;
      pdf.line(x, y, x + cell - 20, y);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(8.5);
      pdf.setTextColor(51, 65, 85);
      pdf.text(label, x, y + 11);
    });
  }

  const pages = pdf.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    pdf.setPage(page);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7.5);
    pdf.setTextColor(100, 116, 139);
    pdf.text(`Printed from SILA ME ${printedOn()}`, MARGIN, height - 18);
    pdf.text(`Page ${page} of ${pages}`, width - MARGIN, height - 18, { align: "right" });
  }
  return pdf;
};

export const downloadPostingPdf = (doc: PostingDocument): void => {
  buildPostingPdf(doc).save(documentFileName(doc, "pdf"));
};

export const postingText = (doc: PostingDocument): string => {
  const lines: string[] = [`${doc.title} ${doc.number}${doc.status ? ` (${doc.status})` : ""}`, ""];
  if (doc.sap) {
    lines.push(
      doc.sap.document ? `SAP material document: ${doc.sap.document}${doc.sap.movementType ? ` (movement ${doc.sap.movementType})` : ""}` : `SAP: ${doc.sap.status || "not posted yet"}`,
      "",
    );
  }
  doc.meta.forEach(([key, value]) => lines.push(`${key}: ${value || "-"}`));
  lines.push("", "Lines:");
  doc.lines.forEach((line, index) => lines.push(`${index + 1}. ${line.join(" | ")}`));
  doc.totals?.forEach(([key, value]) => lines.push(`${key}: ${value}`));
  doc.notes?.forEach(([key, value]) => lines.push(`${key}: ${value}`));
  return lines.join("\n");
};

/** Saves the PDF and opens the mail client with the summary; the PDF is attached by the sender (mail links cannot carry files). */
export const emailPostingDocument = (doc: PostingDocument): void => {
  downloadPostingPdf(doc);
  const subject = doc.emailSubject || `${doc.title} ${doc.number}`;
  const body = `${postingText(doc)}\n\nThe PDF (${documentFileName(doc, "pdf")}) was saved to your downloads; attach it to this mail.`;
  const link = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.slice(0, 1800))}`;
  window.location.href = link;
};
