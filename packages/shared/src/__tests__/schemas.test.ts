import { describe, expect, it } from "vitest";
import { CATEGORY_IDS, DEFAULT_CATEGORIES } from "../categories";
import { ParseRequest, ParseResponse } from "../schemas";

const validExpense = {
  type: "expense",
  amount: 450,
  currency: "INR",
  category: "food",
  merchant: "Swiggy",
  note: "lunch",
  occurredAt: "2026-12-23T13:00:00+05:30",
  paymentMethod: "upi",
  confidence: 0.92,
};

describe("categories", () => {
  it("has metadata for every category id, in the same order", () => {
    expect(DEFAULT_CATEGORIES.map((c) => c.id)).toEqual([...CATEGORY_IDS]);
  });
});

describe("ParseResponse", () => {
  it("accepts a well-formed LLM response with multiple expenses", () => {
    const result = ParseResponse.safeParse({
      isExpense: true,
      expenses: [
        validExpense,
        { ...validExpense, amount: 80, category: "transport", merchant: null },
      ],
    });
    expect(result.success).toBe(true);
  });

  it("rejects a category the model invented", () => {
    const result = ParseResponse.safeParse({
      isExpense: true,
      expenses: [{ ...validExpense, category: "snacks" }],
    });
    expect(result.success).toBe(false);
  });

  it("rejects zero or negative amounts", () => {
    for (const amount of [0, -10]) {
      const result = ParseResponse.safeParse({
        isExpense: true,
        expenses: [{ ...validExpense, amount }],
      });
      expect(result.success).toBe(false);
    }
  });

  it("rejects dates without a timezone offset", () => {
    const result = ParseResponse.safeParse({
      isExpense: true,
      expenses: [{ ...validExpense, occurredAt: "2026-12-23 13:00" }],
    });
    expect(result.success).toBe(false);
  });
});

describe("ParseRequest", () => {
  it("fills defaults for currency and locale and trims the transcript", () => {
    const parsed = ParseRequest.parse({
      transcript: "  spent 450 on lunch at swiggy  ",
      now: "2026-12-23T13:00:00+05:30",
      tz: "Asia/Kolkata",
    });
    expect(parsed.transcript).toBe("spent 450 on lunch at swiggy");
    expect(parsed.currency).toBe("INR");
    expect(parsed.locale).toBe("en-IN");
  });

  it("rejects an over-long transcript (cost guardrail)", () => {
    const result = ParseRequest.safeParse({
      transcript: "a".repeat(501),
      now: "2026-12-23T13:00:00+05:30",
      tz: "Asia/Kolkata",
    });
    expect(result.success).toBe(false);
  });
});
