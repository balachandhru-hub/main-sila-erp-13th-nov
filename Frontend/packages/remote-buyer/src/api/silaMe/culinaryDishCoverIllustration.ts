/** Local Culinary Intelligence illustration when the cover API/engine is unavailable. */

export type CulinaryDishCoverIllustration = {
  dataUrl: string;
  mimeType: string;
  source: "AI_ILLUSTRATION";
  recipeName: string;
};

const escapeXml = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

const paletteFor = (name: string, cuisine: string, category: string): [string, string, string] => {
  const text = `${name} ${cuisine} ${category}`.toLowerCase();
  if (/chicken|butter|tikka|curry|masala|mango/.test(text)) return ["#fff1e8", "#c45f3a", "#7a2e14"];
  if (/fish|seafood|salmon|prawn|shrimp/.test(text)) return ["#e8f5ff", "#2f7fb8", "#123f63"];
  if (/salad|veg|green|herb/.test(text)) return ["#eaf8ef", "#2f9e6d", "#145239"];
  if (/dessert|cake|sweet|chocolate|ice/.test(text)) return ["#ffeaf4", "#c44f86", "#6d2348"];
  if (/drink|beverage|cocktail|mocktail|juice/.test(text)) return ["#e8f7ff", "#1f8fbf", "#0c4c6b"];
  return ["#eef6ff", "#3b7cc9", "#1d446f"];
};

export const buildCulinaryDishCoverIllustration = (input: {
  recipeName: string;
  cuisine?: string | null;
  category?: string | null;
}): CulinaryDishCoverIllustration => {
  const recipeName = (input.recipeName || "Recipe").trim() || "Recipe";
  const cuisine = (input.cuisine || "International").trim() || "International";
  const category = (input.category || "Main Course").trim() || "Main Course";
  const [hue, accent, deep] = paletteFor(recipeName, cuisine, category);
  const title = escapeXml(recipeName.slice(0, 42));
  const sub = escapeXml(`${cuisine} · ${category}`.slice(0, 48));
  const initials = escapeXml((recipeName.slice(0, 2) || "RC").toUpperCase());
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024" role="img">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${hue}"/>
      <stop offset="55%" stop-color="#ffffff"/>
      <stop offset="100%" stop-color="${accent}" stop-opacity="0.35"/>
    </linearGradient>
    <radialGradient id="glow" cx="70%" cy="20%" r="55%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.85"/>
      <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1024" height="1024" fill="url(#g)"/>
  <rect width="1024" height="1024" fill="url(#glow)"/>
  <circle cx="512" cy="430" r="210" fill="${hue}" stroke="${accent}" stroke-width="10"/>
  <circle cx="512" cy="430" r="126" fill="${accent}" fill-opacity="0.18"/>
  <text x="512" y="455" text-anchor="middle" font-family="Georgia, serif" font-size="92" font-weight="700" fill="${deep}">${initials}</text>
  <text x="512" y="720" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="48" font-weight="700" fill="${deep}">${title}</text>
  <text x="512" y="780" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="28" fill="${accent}">${sub}</text>
  <text x="512" y="960" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="22" fill="${deep}" fill-opacity="0.55">Culinary Intelligence illustration</text>
</svg>`;
  const dataUrl = `data:image/svg+xml;base64,${typeof btoa === "function" ? btoa(unescape(encodeURIComponent(svg))) : Buffer.from(svg, "utf8").toString("base64")}`;
  return {
    dataUrl,
    mimeType: "image/svg+xml",
    source: "AI_ILLUSTRATION",
    recipeName,
  };
};
