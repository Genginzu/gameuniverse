import { describe, it, expect } from "vitest";
import { firstErrorMessage } from "@/lib/utils/firstErrorMessage";

describe("firstErrorMessage", () => {
  it("returns undefined when there is no error", () => {
    expect(firstErrorMessage(undefined)).toBeUndefined();
    expect(firstErrorMessage(null)).toBeUndefined();
    expect(firstErrorMessage({})).toBeUndefined();
  });

  it("reads the message of a plain field error", () => {
    expect(firstErrorMessage({ type: "too_big", message: "ratingMax" })).toBe("ratingMax");
  });

  it("reads a list-level error stored on root", () => {
    expect(firstErrorMessage({ root: { message: "positivePointsMax" } })).toBe(
      "positivePointsMax"
    );
  });

  it("finds an item error stored at its index in an array field", () => {
    const itemErrors = [undefined, { type: "too_small", message: "pointEmpty" }];
    expect(firstErrorMessage(itemErrors)).toBe("pointEmpty");
  });

  it("prefers the list-level message over item errors", () => {
    const errors = Object.assign([{ message: "pointEmpty" }], { message: "positivePointsMax" });
    expect(firstErrorMessage(errors)).toBe("positivePointsMax");
  });
});
