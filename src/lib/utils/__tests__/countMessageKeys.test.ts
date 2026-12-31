import { describe, it, expect } from "vitest";
import { countMessageKeys } from "@/lib/utils/countMessageKeys";

describe("countMessageKeys", () => {
  it("returns 0 for an empty tree", () => {
    expect(countMessageKeys({})).toBe(0);
  });

  it("counts only leaf strings across nested namespaces", () => {
    const messages = {
      common: { save: "Save", cancel: "Cancel" },
      admin: { languages: { title: "Languages", form: { code: "Code" } } },
      root: "Root",
    };
    expect(countMessageKeys(messages)).toBe(5);
  });
});
