import { describe, it, expect } from "vitest";
import { REVIEW_VALIDATION_KEYS, reviewSchema } from "../review";
import fr from "@/messages/fr.json";
import en from "@/messages/en.json";

const VALID = {
  rating: 15,
  content: "<p>Great game</p>",
  positivePoints: ["Good story"],
  negativePoints: ["Too short"],
};

describe("reviewSchema", () => {
  it("accepts valid review data", () => {
    expect(reviewSchema.safeParse(VALID).success).toBe(true);
  });

  it("accepts empty point lists", () => {
    expect(
      reviewSchema.safeParse({ ...VALID, positivePoints: [], negativePoints: [] }).success
    ).toBe(true);
  });

  it.each([
    ["missing rating", { rating: undefined }],
    ["rating above 20", { rating: 21 }],
    ["rating below 0", { rating: -1 }],
    ["content empty after HTML stripping", { content: "<p>   </p>" }],
    ["content longer than 5000 characters", { content: `<p>${"a".repeat(5001)}</p>` }],
    ["point longer than 200 characters", { positivePoints: ["a".repeat(201)] }],
    ["empty point string", { positivePoints: [""] }],
    [
      "more than 10 positive points",
      { positivePoints: Array.from({ length: 11 }, (_, i) => `P${i}`) },
    ],
  ])("rejects %s", (_label, override) => {
    expect(reviewSchema.safeParse({ ...VALID, ...override }).success).toBe(false);
  });

  it("reports an issue per invalid field", () => {
    const result = reviewSchema.safeParse({ ...VALID, rating: 25, content: "" });
    expect(result.success).toBe(false);
    const paths = result.error?.issues.map((issue) => issue.path.join("."));
    expect(paths).toEqual(expect.arrayContaining(["rating", "content"]));
  });

  it("uses translatable validation keys as issue messages", () => {
    const result = reviewSchema.safeParse({
      rating: 25,
      content: "<p></p>",
      positivePoints: [""],
      negativePoints: Array.from({ length: 11 }, (_, i) => `N${i}`),
    });
    const messages = result.error?.issues.map((issue) => issue.message) ?? [];
    expect(messages.length).toBeGreaterThan(0);
    for (const message of messages) expect(REVIEW_VALIDATION_KEYS).toContain(message);
  });

  it.each(["fr", "en"])("has a %s translation for every validation key", (locale) => {
    const messages = locale === "fr" ? fr : en;
    const translations = messages.gameDetails.reviews.validation as Record<string, string>;
    for (const key of [...REVIEW_VALIDATION_KEYS, "invalid"]) {
      expect(translations[key]).toBeTruthy();
    }
  });
});
