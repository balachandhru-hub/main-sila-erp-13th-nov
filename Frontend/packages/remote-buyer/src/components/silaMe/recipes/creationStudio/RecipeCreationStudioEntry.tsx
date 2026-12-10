import React, { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import CulinaryRecipePlannerWorkspace from "../culinary/CulinaryRecipePlannerWorkspace";
import type { CulinaryWorkspaceKind } from "../silaRecipeRoutes";
import {
  resolveSilaRecipeBackPath,
  silaRecipeCatalogPath,
} from "../silaRecipeRoutes";
import "../culinary/CulinarySuite.css";

interface RecipeCreationStudioEntryProps {
  shellKey: string;
  onOpenWorkspace: (target: CulinaryWorkspaceKind) => void;
  onExit: () => void;
}

/** Full-screen Create Recipe entry that opens the unified Recipe Creation Studio with an empty manual draft. */
const RecipeCreationStudioEntry: React.FC<RecipeCreationStudioEntryProps> = ({
  shellKey,
  onOpenWorkspace,
  onExit,
}) => {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    document.body.classList.add("sila-intelligence-focus");
    return () => {
      document.body.classList.remove("sila-intelligence-focus");
    };
  }, []);

  const handleBack = () => {
    // Prefer the screen that opened Create Recipe (catalog / overview / AI planner).
    // Do not use browser history — that often exits Recipe Studio to buyer HOME.
    navigate(
      resolveSilaRecipeBackPath(location.pathname, location.state, silaRecipeCatalogPath()),
    );
  };

  return (
    <div className="cs2-shell cs2-shell--focus" data-testid="recipe-creation-studio-entry-shell">
      <div className="cs2-workspace-fs is-fullscreen">
        <header className="cs2-focus-chrome" data-testid="recipe-creation-focus-chrome">
          <div className="cs2-focus-chrome__left">
            <button
              type="button"
              className="sila-studio-btn sila-studio-btn--secondary"
              onClick={handleBack}
              data-testid="recipe-creation-focus-back"
            >
              <ArrowLeft size={15} strokeWidth={1.9} aria-hidden="true" />
              <span>Back</span>
            </button>
            <div className="cs2-focus-chrome__title">
              <strong>Recipe Creation Studio</strong>
              <span>Manual draft · classic Material Catalog on Ingredients</span>
            </div>
          </div>
        </header>
        <CulinaryRecipePlannerWorkspace
          key={shellKey}
          autoCreateManualDraft
          onOpenWorkspace={onOpenWorkspace}
          onManualDraftExit={onExit}
        />
      </div>
    </div>
  );
};

export default RecipeCreationStudioEntry;
