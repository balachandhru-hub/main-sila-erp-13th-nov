import React from "react";
import "./control/SilaControl.css";

interface SilaDocLinkProps {
  /** Document / master number shown as the link (ITO*, SC*, GI*, ADJ*, recipe, product, plant, …). */
  label: string;
  onOpen: () => void;
  /** Optional aria prefix; defaults to "Open". */
  verb?: string;
  className?: string;
  disabled?: boolean;
  title?: string;
  children?: React.ReactNode;
}

/**
 * Primary open control for document numbers in lists/trackers.
 * Prefer this over a separate Open button.
 */
const SilaDocLink: React.FC<SilaDocLinkProps> = ({
  label,
  onOpen,
  verb = "Open",
  className,
  disabled = false,
  title,
  children,
}) => (
  <button
    type="button"
    className={["sctl-link", "sila-doc-link", className].filter(Boolean).join(" ")}
    aria-label={`${verb} ${label}`}
    title={title ?? `${verb} ${label}`}
    disabled={disabled}
    onClick={(event) => {
      event.stopPropagation();
      onOpen();
    }}
  >
    {children ?? label}
  </button>
);

export default SilaDocLink;
