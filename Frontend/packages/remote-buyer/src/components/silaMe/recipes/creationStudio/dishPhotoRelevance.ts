const STOP = new Set([
  "a", "an", "the", "of", "and", "or", "with", "for", "to", "in", "on", "by", "from",
  "dish", "recipe", "food", "style", "plate", "plated", "photo", "image", "file", "jpg", "png",
]);

const GENERIC = new Set([
  "curry", "soup", "stew", "salad", "sauce", "rice", "noodles", "pasta", "bread",
  "grilled", "fried", "baked", "roast", "roasted", "steamed", "boiled",
  "special", "house", "classic", "signature", "homemade", "fresh",
]);

export function significantDishTokens(recipeName: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of recipeName.split(/[\s\-/(),]+/)) {
    const token = part.trim().replace(/^[.'"]+|[.'"]+$/g, "");
    const key = token.toLowerCase();
    if (token.length < 3 || STOP.has(key) || seen.has(key)) continue;
    seen.add(key);
    out.push(token);
  }
  return out;
}

/** Reject unrelated web hits (e.g. Puttu for Mango Fish Curry). */
export function isDishPhotoTitleRelevant(recipeName: string, candidateTitle?: string | null): boolean {
  if (!recipeName?.trim() || !candidateTitle?.trim()) return false;
  let title = candidateTitle.replace(/^(File:|Image:)/i, "").trim();
  title = title.replace(/\.[a-z0-9]{2,5}$/i, "");
  title = title.replace(/[_-]/g, " ");
  const tokens = significantDishTokens(recipeName);
  if (!tokens.length) {
    return title.toLowerCase().includes(recipeName.trim().toLowerCase());
  }
  const titleLower = title.toLowerCase();
  if (titleLower.includes(recipeName.trim().toLowerCase())) return true;
  const distinctive = tokens.filter((t) => !GENERIC.has(t.toLowerCase()));
  const required = distinctive.length ? distinctive : tokens;
  return required.every((t) => titleLower.includes(t.toLowerCase()));
}

export function scoreDishPhotoTitle(recipeName: string, candidateTitle?: string | null): number {
  if (!isDishPhotoTitleRelevant(recipeName, candidateTitle)) return 0;
  let title = (candidateTitle || "").replace(/^(File:|Image:)/i, "");
  title = title.replace(/\.[a-z0-9]{2,5}$/i, "").replace(/[_-]/g, " ").trim().toLowerCase();
  const recipe = recipeName.trim().toLowerCase();
  const tokens = significantDishTokens(recipeName);
  const hits = tokens.filter((t) => title.includes(t.toLowerCase())).length;
  let phraseBonus = 0;
  if (title.includes(recipe)) phraseBonus = 40;
  else if (tokens.length >= 2 && tokens.every((t) => title.includes(t.toLowerCase()))) {
    const titleWords = title.split(/\s+/).filter(Boolean).length;
    phraseBonus = Math.max(0, 24 - Math.max(0, titleWords - tokens.length) * 4);
  }
  return hits * 10 + phraseBonus - Math.min(title.length, 60);
}
