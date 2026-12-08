/**
 * Local kitchen voice intent resolution for SILA Voice.
 * Transcription/NLU may come from a provider; authoritative resolution stays local.
 * Transaction-changing intents always require explicit confirmation.
 */

export type KitchenVoiceIntent =
  | "SHOW_STOCK"
  | "REQUEST_MATERIAL"
  | "RECORD_WASTE"
  | "RECORD_STAFF_MEAL"
  | "CONFIRM_PHYSICAL_STOCK"
  | "SHOW_SHORTAGE_ENQUIRIES"
  | "UPDATE_EVENT_GUESTS"
  | "CLOSE_MEAL"
  | "UNKNOWN";

export interface KitchenVoiceActionPreview {
  intent: KitchenVoiceIntent;
  transcript: string;
  requiresConfirmation: boolean;
  materialHint?: string;
  quantity?: number;
  uom?: string;
  guestCount?: number;
  summary: string;
  missing: string[];
}

const normalize = (text: string): string =>
  (text || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s.]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

const WORD_QTY: Record<string, number> = {
  half: 0.5,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
};

const qtyMatch = (text: string): { quantity: number; uom: string } | null => {
  const numeric = text.match(/(\d+(?:\.\d+)?)\s*(kg|kilo|kilos|g|gram|grams)?/i);
  if (numeric) {
    const quantity = Number(numeric[1]);
    const raw = (numeric[2] || "kg").toLowerCase();
    const uom = raw.startsWith("g") && !raw.startsWith("k") ? "G" : "KG";
    return { quantity, uom };
  }
  const word = text.match(/\b(half|one|two|three|four|five|six|seven|eight|nine|ten)\b(?:\s+a)?\s*(kg|kilo|kilos)?/i);
  if (!word) return null;
  const quantity = WORD_QTY[word[1].toLowerCase()];
  return { quantity, uom: "KG" };
};

const materialFrom = (text: string): string | undefined => {
  if (/\bchicken\b/i.test(text)) return "Chicken";
  if (/\bbeef\b/i.test(text)) return "Beef";
  if (/\blamb\b/i.test(text)) return "Lamb";
  return undefined;
};

export const resolveKitchenVoiceIntent = (transcript: string): KitchenVoiceActionPreview => {
  const text = normalize(transcript);
  const qty = qtyMatch(text);
  const material = materialFrom(text);
  const missing: string[] = [];

  if (/show .*shortage|pending shortage|shortage enquir/i.test(text)) {
    return {
      intent: "SHOW_SHORTAGE_ENQUIRIES",
      transcript,
      requiresConfirmation: false,
      summary: "Show pending Material Shortage Enquiries for my kitchen.",
      missing,
    };
  }

  if (/confirm .*stock|physical .*stock|stock is zero|stock is 0/i.test(text)) {
    if (!material) missing.push("material");
    const zero = /zero|\b0\b/.test(text);
    return {
      intent: "CONFIRM_PHYSICAL_STOCK",
      transcript,
      requiresConfirmation: true,
      materialHint: material,
      quantity: zero ? 0 : qty?.quantity,
      uom: qty?.uom ?? "KG",
      summary: `Confirm physical ${material ?? "material"} stock is ${zero ? 0 : qty?.quantity ?? "?"}.`,
      missing,
    };
  }

  if (/show .*stock|stock in my kitchen/i.test(text)) {
    return {
      intent: "SHOW_STOCK",
      transcript,
      requiresConfirmation: false,
      materialHint: material,
      summary: `Show ${material ?? "material"} stock in my kitchen.`,
      missing: material ? [] : ["material"],
    };
  }

  if (/request|need .*kilo|order .*kilo/i.test(text)) {
    if (!material) missing.push("material");
    if (!qty) missing.push("quantity");
    return {
      intent: "REQUEST_MATERIAL",
      transcript,
      requiresConfirmation: true,
      materialHint: material,
      quantity: qty?.quantity,
      uom: qty?.uom,
      summary: `Request ${qty?.quantity ?? "?"} ${qty?.uom ?? "KG"} of ${material ?? "material"} (preview only).`,
      missing,
    };
  }

  if (/waste|spoiled|spoilage/i.test(text)) {
    if (!material) missing.push("material");
    if (!qty) missing.push("quantity");
    return {
      intent: "RECORD_WASTE",
      transcript,
      requiresConfirmation: true,
      materialHint: material,
      quantity: qty?.quantity,
      uom: qty?.uom,
      summary: `Record waste ${qty?.quantity ?? "?"} ${qty?.uom ?? "KG"} ${material ?? ""}`.trim(),
      missing,
    };
  }

  if (/staff meal/i.test(text)) {
    if (!material) missing.push("material");
    if (!qty) missing.push("quantity");
    return {
      intent: "RECORD_STAFF_MEAL",
      transcript,
      requiresConfirmation: true,
      materialHint: material,
      quantity: qty?.quantity,
      uom: qty?.uom,
      summary: `Record staff meal usage ${qty?.quantity ?? "?"} ${qty?.uom ?? "KG"} ${material ?? ""}`.trim(),
      missing,
    };
  }

  if (/guest count|increase .*guests|guests to/i.test(text)) {
    const guests = text.match(/(\d{3,5})/);
    if (!guests) missing.push("guestCount");
    return {
      intent: "UPDATE_EVENT_GUESTS",
      transcript,
      requiresConfirmation: true,
      guestCount: guests ? Number(guests[1]) : undefined,
      summary: `Update today's event guest count to ${guests?.[1] ?? "?"}.`,
      missing,
    };
  }

  if (/close .*lunch|close .*meal|close today's/i.test(text)) {
    return {
      intent: "CLOSE_MEAL",
      transcript,
      requiresConfirmation: true,
      summary: "Close today's kitchen meal / reconciliation (requires confirmation).",
      missing,
    };
  }

  return {
    intent: "UNKNOWN",
    transcript,
    requiresConfirmation: false,
    summary: "Could not resolve a kitchen action. Use text fallback.",
    missing: ["intent"],
  };
};
