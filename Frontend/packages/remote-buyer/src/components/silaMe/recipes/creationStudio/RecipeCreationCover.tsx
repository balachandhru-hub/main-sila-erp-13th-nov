import React, { useEffect, useRef, useState } from "react";
import { Camera, Pencil, Sparkles, Trash2 } from "lucide-react";
import { resolveStudioKind, StudioCover } from "../recipeStudioVisuals";
import { RECIPE_PICTURE_ACCEPT, validateRecipePictureFile } from "../recipeStudioPicture";

interface RecipeCreationCoverProps {
  title: string;
  cuisine?: string | null;
  category?: string | null;
  coverUrl?: string | null;
  coverSource?: string | null;
  busy?: boolean;
  onGenerateAi: () => void;
  onUploadFile: (file: File) => void | Promise<void>;
  onRemove: () => void;
}

const RecipeCreationCover: React.FC<RecipeCreationCoverProps> = ({
  title,
  cuisine,
  category,
  coverUrl,
  coverSource,
  busy,
  onGenerateAi,
  onUploadFile,
  onRemove,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [imageBroken, setImageBroken] = useState(false);
  const kind = resolveStudioKind(title, cuisine, category);

  useEffect(() => {
    setImageBroken(false);
  }, [coverUrl]);

  const pick = async (file: File | undefined) => {
    setLocalError(null);
    if (!file) return;
    const check = await validateRecipePictureFile(file);
    if (!check.ok) {
      setLocalError(check.error);
      return;
    }
    await onUploadFile(file);
    setMenuOpen(false);
  };

  const showImage = Boolean(coverUrl) && !imageBroken;

  return (
    <div className="rcs-cover" data-testid="recipe-creation-cover">
      <div className="rcs-cover__frame">
        {showImage ? (
          <img
            src={coverUrl || undefined}
            alt={title || "Recipe cover"}
            className="rcs-cover__img"
            onError={() => setImageBroken(true)}
          />
        ) : (
          <StudioCover kind={kind} title={title} subtitle={category || cuisine || "Add a picture"} />
        )}
        {busy ? <div className="rcs-cover__busy">Updating…</div> : null}
      </div>
      <div className="rcs-cover__toolbar">
        <button
          type="button"
          className="rcs-cover__edit"
          title="Edit picture"
          aria-expanded={menuOpen}
          aria-label="Edit recipe picture"
          onClick={() => setMenuOpen((v) => !v)}
        >
          <Pencil size={14} />
          Edit
        </button>
        {menuOpen ? (
          <div className="rcs-cover__menu" role="menu">
            <button
              type="button"
              role="menuitem"
              disabled={busy}
              onClick={() => {
                setMenuOpen(false);
                onGenerateAi();
              }}
            >
              <Sparkles size={14} /> Culinary Intelligence
            </button>
            <button
              type="button"
              role="menuitem"
              disabled={busy}
              onClick={() => inputRef.current?.click()}
            >
              <Camera size={14} /> Upload picture
            </button>
            {coverUrl ? (
              <button
                type="button"
                role="menuitem"
                disabled={busy}
                onClick={() => {
                  setMenuOpen(false);
                  onRemove();
                }}
              >
                <Trash2 size={14} /> Remove
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
      {coverSource ? <span className="rcs-cover__source">{coverSourceLabel(coverSource)}</span> : null}
      {localError ? <span className="rcs-cover__error">{localError}</span> : null}
      <input
        ref={inputRef}
        type="file"
        accept={RECIPE_PICTURE_ACCEPT}
        capture="environment"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          void pick(file);
        }}
      />
    </div>
  );
};

function coverSourceLabel(source: string): string {
  const key = source.toUpperCase();
  if (key === "AI_GENERATED") return "Gemini photo";
  if (key === "GOOGLE_SEARCH") return "Google image";
  if (key === "WEB_PHOTO") return "Web photo";
  if (key === "AI_ILLUSTRATION") return "AI illustration";
  if (key === "UPLOAD") return "Uploaded";
  return source;
}

export default RecipeCreationCover;
