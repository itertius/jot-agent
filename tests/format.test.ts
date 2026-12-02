import { describe, expect, it } from "vitest";
import { formatMoney } from "@/lib/format";
import { matchCategory } from "@/server/category-match";

describe("formatMoney", () => {
  it("formats THB", () => {
    expect(formatMoney(1234.5, "THB", "en")).toBe("฿1,234.50");
  });
});

describe("matchCategory", () => {
  const cats = [
    { id: "1", name: "Food & Drink", nameTh: "อาหารและเครื่องดื่ม", type: "expense" },
    { id: "2", name: "Transport", nameTh: "การเดินทาง", type: "expense" },
    { id: "3", name: "Salary", nameTh: "เงินเดือน", type: "income" },
  ] as const;
  it("matches exact, Thai, and partial names", () => {
    expect(matchCategory([...cats], "food & drink")?.id).toBe("1");
    expect(matchCategory([...cats], "เงินเดือน")?.id).toBe("3");
    expect(matchCategory([...cats], "transport", "expense")?.id).toBe("2");
    expect(matchCategory([...cats], "Salary", "expense")).toBeUndefined();
  });
});
