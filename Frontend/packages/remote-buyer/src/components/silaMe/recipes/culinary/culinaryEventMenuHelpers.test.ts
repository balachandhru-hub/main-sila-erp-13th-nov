import { describe, expect, it } from "vitest";
import {
  consolidateEventMaterials,
  defaultPortionSize,
  defaultPortionUom,
  eventDisplayCurrency,
  formatEventMoney,
  normalizeCourseName,
} from "./culinaryEventMenuHelpers";

describe("culinaryEventMenuHelpers", () => {
  it("normalizes courses and prefers PORTION/ML over G", () => {
    expect(normalizeCourseName("welcome drink")).toBe("Welcome Drinks");
    expect(normalizeCourseName("Main")).toBe("Main Courses");
    expect(defaultPortionUom("Welcome Drinks", true)).toBe("ML");
    expect(defaultPortionUom("Main Courses")).toBe("PORTION");
    expect(defaultPortionSize("Beverages", true)).toBe(150);
  });

  it("forces AED display for INR/blank currency", () => {
    expect(eventDisplayCurrency("INR")).toBe("AED");
    expect(eventDisplayCurrency("")).toBe("AED");
    expect(formatEventMoney(445213.6, "INR")).toContain("AED");
  });

  it("consolidates shortages with transfer recommendation", () => {
    const rows = consolidateEventMaterials(
      [
        {
          dishName: "Salad",
          ingredientName: "Lettuce",
          materialCode: "M1",
          materialDescription: "Lettuce",
          requiredQty: 10,
          recipeUom: "KG",
          onHandStock: 2,
          stockIndicator: "SHORT",
        },
        {
          dishName: "Wrap",
          ingredientName: "Lettuce",
          materialCode: "M1",
          materialDescription: "Lettuce",
          requiredQty: 5,
          recipeUom: "KG",
          onHandStock: 1,
          stockIndicator: "SHORT",
        },
      ],
      { sisterLocationLabel: "Central Store" },
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].requiredQty).toBe(15);
    expect(rows[0].onHandQty).toBe(3);
    expect(rows[0].shortageQty).toBe(12);
    expect(rows[0].recommendedTransferFrom).toBe("Central Store");
  });
});
