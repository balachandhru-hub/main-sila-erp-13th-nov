import React, { useState } from "react";
import { FileDown, FileSpreadsheet, Mail, Printer } from "lucide-react";
import { toastService } from "@vosox/shared-ui";
import { downloadPostingPdf, emailPostingDocument, printPostingDocument, type PostingDocument } from "./postingDocument";
import { downloadTableExcel } from "../../../api/silaMe/silaReportsApi";
import "./PostingDocActions.css";

interface PostingDocActionsProps {
  /** Builds the document at click time, so the latest SAP document number is printed. */
  build: () => PostingDocument | null;
  /** Also offer an Excel download of the lines. */
  excel?: boolean;
  className?: string;
}

/** Print, PDF and e-mail icons for any posted stock document. */
const PostingDocActions: React.FC<PostingDocActionsProps> = ({ build, excel = false, className }) => {
  const [busy, setBusy] = useState(false);

  const run = (action: (doc: PostingDocument) => void | Promise<void>) => async () => {
    const doc = build();
    if (!doc) {
      toastService.error("Nothing to print yet.");
      return;
    }
    setBusy(true);
    try {
      await action(doc);
    } catch (err: unknown) {
      toastService.error(err instanceof Error ? err.message : "Could not create the document.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <span className={`pda${className ? ` ${className}` : ""}`} role="group" aria-label="Print, PDF and e-mail">
      <button type="button" className="pda__btn" title="Print" aria-label="Print" disabled={busy} onClick={run(printPostingDocument)}>
        <Printer size={16} aria-hidden />
      </button>
      <button type="button" className="pda__btn" title="Download PDF" aria-label="Download PDF" disabled={busy} onClick={run(downloadPostingPdf)}>
        <FileDown size={16} aria-hidden />
      </button>
      <button type="button" className="pda__btn" title="Send by e-mail" aria-label="Send by e-mail" disabled={busy} onClick={run(emailPostingDocument)}>
        <Mail size={16} aria-hidden />
      </button>
      {excel && (
        <button
          type="button"
          className="pda__btn"
          title="Download Excel"
          aria-label="Download Excel"
          disabled={busy}
          onClick={run((doc) =>
            downloadTableExcel(
              {
                title: `${doc.title} ${doc.number}`,
                subtitle: doc.meta.map(([key, value]) => `${key}: ${value}`).join("\n"),
                sheetName: doc.number,
                columns: doc.columns.map((column) => column.title),
                rows: doc.lines,
              },
              `${doc.title}-${doc.number}`.replace(/[^a-z0-9-]+/gi, "-"),
            ),
          )}
        >
          <FileSpreadsheet size={16} aria-hidden />
        </button>
      )}
    </span>
  );
};

export default PostingDocActions;

interface PostingModalHeaderProps {
  heading: string;
  subHeading?: string;
  actions?: React.ReactNode;
}

/** Heading of a posting dialog with the print / PDF / mail icons beside it (use as the modal's customHeader). */
export const PostingModalHeader: React.FC<PostingModalHeaderProps> = ({ heading, subHeading, actions }) => (
  <div className="pda-head">
    <div>
      <h2 className="sila-modal-title">{heading}</h2>
      {subHeading && <p className="sila-card-subtitle">{subHeading}</p>}
    </div>
    {actions && <div className="pda-head__actions">{actions}</div>}
  </div>
);
