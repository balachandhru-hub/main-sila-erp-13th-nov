import type { CulinaryWorkspaceKind } from "../silaRecipeRoutes";

export type IntelligenceFocusKind = Exclude<CulinaryWorkspaceKind, "overview" | "menus">;

export interface IntelligenceSibling {
  kind: IntelligenceFocusKind;
  label: string;
}

export interface IntelligenceFocusMeta {
  title: string;
  siblings: IntelligenceSibling[];
}

/** Culinary Intelligence workspaces that open as dedicated full-screen tools. */
export const isIntelligenceFocusKind = (
  kind: CulinaryWorkspaceKind,
): kind is IntelligenceFocusKind => kind !== "overview" && kind !== "menus";

export const getIntelligenceFocusMeta = (
  kind: CulinaryWorkspaceKind,
): IntelligenceFocusMeta | null => {
  if (!isIntelligenceFocusKind(kind)) return null;

  switch (kind) {
    case "ai-planner":
      return {
        title: "Recipe Creation Studio",
        siblings: [{ kind: "ai-planner", label: "AI Recipe Builder" }],
      };
    case "materials":
    case "material-requests":
      return {
        title: kind === "materials" ? "Material Intelligence" : "Material Requests",
        siblings: [
          { kind: "materials", label: "Material Intelligence" },
          { kind: "material-requests", label: "Material Requests" },
        ],
      };
    case "events":
    case "mrp":
    case "procurement":
      return {
        title:
          kind === "events"
            ? "AI Event Builder"
            : kind === "mrp"
              ? "Event Material Requirements"
              : "Event Procurement",
        siblings: [
          { kind: "events", label: "AI Event Builder" },
          { kind: "mrp", label: "Event MRP" },
          { kind: "procurement", label: "Event Procurement" },
        ],
      };
    case "food-cost":
    case "event-pnl":
      return {
        title: kind === "food-cost" ? "Food Cost Studio" : "Event P&L",
        siblings: [
          { kind: "food-cost", label: "Food Cost Studio" },
          { kind: "event-pnl", label: "Event P&L" },
        ],
      };
    case "production":
      return {
        title: "Production Planner",
        siblings: [{ kind: "production", label: "Production Planner" }],
      };
    case "analytics":
    case "reports":
    case "consumption":
      return {
        title:
          kind === "analytics"
            ? "Analytics"
            : kind === "reports"
              ? "Report Studio"
              : "Consumption Intelligence",
        siblings: [
          { kind: "analytics", label: "Analytics" },
          { kind: "reports", label: "Report Studio" },
          { kind: "consumption", label: "Consumption Intelligence" },
        ],
      };
    case "ai-setup":
      return {
        title: "Culinary AI Engine Setup",
        siblings: [{ kind: "ai-setup", label: "AI Setup" }],
      };
    default:
      return null;
  }
};
