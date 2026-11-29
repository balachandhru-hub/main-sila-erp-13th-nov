const UNITS: { limit: number; suffix: string }[] = [
  { limit: 1e9, suffix: "B" },
  { limit: 1e6, suffix: "M" },
  { limit: 1e3, suffix: "K" },
];

const prefix = (currency?: string | null): string => (currency ? `${currency} ` : "");

/** "AED 18.46B", "AED 244.94M", "AED 48.25K" or the plain amount below a thousand. */
export const compactMoney = (value: number, currency?: string | null): string => {
  const sign = value < 0 ? "-" : "";
  const amount = Math.abs(value);
  const unit = UNITS.find((entry) => amount >= entry.limit);
  if (!unit) return `${sign}${prefix(currency)}${amount.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
  return `${sign}${prefix(currency)}${(amount / unit.limit).toFixed(2)}${unit.suffix}`;
};

/** "AED 18,457,904,380": the full amount, grouped, without decimals. */
export const exactMoney = (value: number, currency?: string | null): string =>
  `${value < 0 ? "-" : ""}${prefix(currency)}${Math.abs(value).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
