import { describe, it, expect } from "vitest";
import { commentSchema, commentValidationKey } from "@/lib/validations/comment";

describe("commentSchema", () => {
  it("accepts valid content", () => {
    const result = commentSchema.safeParse({ content: "Un bon personnage !" });
    expect(result.success).toBe(true);
  });

  it("rejects empty string", () => {
    const result = commentSchema.safeParse({ content: "" });
    expect(result.success).toBe(false);
  });

  it("rejects whitespace-only string", () => {
    const result = commentSchema.safeParse({ content: "   \t\n  " });
    expect(result.success).toBe(false);
  });

  it("accepts content at exactly 1000 characters", () => {
    const content = "a".repeat(1000);
    const result = commentSchema.safeParse({ content });
    expect(result.success).toBe(true);
  });

  it("rejects content at 1001 characters", () => {
    const content = "a".repeat(1001);
    const result = commentSchema.safeParse({ content });
    expect(result.success).toBe(false);
  });

  it("validates trimmed length, not raw length", () => {
    // 998 chars + 2 leading spaces = 1000 raw, but trimmed is 998 → valid
    const content = "  " + "b".repeat(998);
    const result = commentSchema.safeParse({ content });
    expect(result.success).toBe(true);
  });

  it("rejects when trimmed length exceeds 1000", () => {
    // 1001 chars + surrounding spaces → trimmed is 1001 → invalid
    const content = " " + "c".repeat(1001) + " ";
    const result = commentSchema.safeParse({ content });
    expect(result.success).toBe(false);
  });

  it("reports contentRequired for empty content", () => {
    const result = commentSchema.safeParse({ content: "" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.map((i) => i.message)).toContain("contentRequired");
    }
  });

  it("reports contentRequired for whitespace-only content", () => {
    const result = commentSchema.safeParse({ content: "   " });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.map((i) => i.message)).toContain("contentRequired");
    }
  });

  it("reports contentTooLong for content exceeding 1000 chars", () => {
    const result = commentSchema.safeParse({ content: "x".repeat(1001) });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.map((i) => i.message)).toContain("contentTooLong");
    }
  });
});

describe("commentValidationKey", () => {
  it("keeps known keys", () => {
    expect(commentValidationKey("contentRequired")).toBe("contentRequired");
    expect(commentValidationKey("contentTooLong")).toBe("contentTooLong");
  });

  it("maps unknown messages to invalid", () => {
    expect(commentValidationKey("Expected string")).toBe("invalid");
  });
});