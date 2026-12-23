import { describe, expect, it } from "vitest";
import { CATEGORY_IDS, DEFAULT_CATEGORIES } from "../categories";
import { ParseRequest, ParseResponse, RegisterDeviceRequest } from "../schemas";

const validExpense = {
  type: "expense",
  amount: 450,
  currency: "INR",
  category: "food",
  merchant: "Swiggy",
  note: "lunch",
  date: "2026-12-23",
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

  it("requires a plain calendar date (YYYY-MM-DD)", () => {
    for (const date of ["2026-12-23T13:00:00Z", "23/12/2026", "2026-13-01"]) {
      const result = ParseResponse.safeParse({
        isExpense: true,
        expenses: [{ ...validExpense, date }],
      });
      expect(result.success).toBe(false);
    }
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

describe("RegisterDeviceRequest", () => {
  it("accepts a uuid install id and a known platform", () => {
    const result = RegisterDeviceRequest.safeParse({
      installId: "01941c3a-7b2e-7c4d-9a1b-2c3d4e5f6a7b",
      platform: "android",
    });
    expect(result.success).toBe(true);
  });

  it("rejects a non-uuid install id or an unknown platform", () => {
    expect(RegisterDeviceRequest.safeParse({ installId: "abc", platform: "ios" }).success).toBe(false);
    expect(
      RegisterDeviceRequest.safeParse({
        installId: "01941c3a-7b2e-7c4d-9a1b-2c3d4e5f6a7b",
        platform: "web",
      }).success,
    ).toBe(false);
  });
});
