/** "0203 · Spirits": the code with its description, or either one alone. */
export const codeWithDescription = (code?: string | null, description?: string | null): string => {
  const value = code?.trim();
  const text = description?.trim();
  if (value && text && text.toLowerCase() !== value.toLowerCase()) return `${value} · ${text}`;
  return value || text || "—";
};
