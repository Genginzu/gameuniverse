import { describe, it, expect } from "vitest";
import { isPointOnContainedImage } from "@/lib/utils/containedImage";

const box = { left: 0, top: 0, width: 1600, height: 900 };
const portrait = { width: 600, height: 800 };

describe("isPointOnContainedImage", () => {
  it("returns true for a point on the rendered image", () => {
    expect(isPointOnContainedImage(box, portrait, 800, 450)).toBe(true);
  });

  it("returns false for a point in the side bands of a portrait image", () => {
    expect(isPointOnContainedImage(box, portrait, 100, 450)).toBe(false);
    expect(isPointOnContainedImage(box, portrait, 1500, 450)).toBe(false);
  });

  it("returns false for a point in the top band of a landscape image", () => {
    const tallBox = { left: 0, top: 0, width: 800, height: 1200 };
    expect(isPointOnContainedImage(tallBox, { width: 1600, height: 900 }, 400, 50)).toBe(false);
  });

  it("accounts for the box offset", () => {
    const offsetBox = { left: 100, top: 50, width: 1600, height: 900 };
    expect(isPointOnContainedImage(offsetBox, portrait, 900, 500)).toBe(true);
    expect(isPointOnContainedImage(offsetBox, portrait, 150, 500)).toBe(false);
  });

  it("treats the whole box as image while the natural size is unknown", () => {
    expect(isPointOnContainedImage(box, { width: 0, height: 0 }, 10, 10)).toBe(true);
  });
});
