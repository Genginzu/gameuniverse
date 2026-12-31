import { describe, expect, it } from "vitest";
import { getPlatformDisplayName, isPlatformIconImage } from "@/lib/utils/platformDisplayName";

describe("getPlatformDisplayName", () => {
  const translations = [
    { language_code: "fr", name: "" },
    { language_code: "en", name: "Amiga" },
  ];

  it("uses the locale name when present", () => {
    expect(
      getPlatformDisplayName(
        { slug: "amiga", translations: [{ language_code: "fr", name: "Amiga FR" }, ...translations] },
        "fr"
      )
    ).toBe("Amiga FR");
  });

  it("falls back to another named translation, then to the slug", () => {
    expect(getPlatformDisplayName({ slug: "amiga", translations }, "fr")).toBe("Amiga");
    expect(getPlatformDisplayName({ slug: "amiga", translations: [] }, "fr")).toBe("amiga");
  });
});

describe("isPlatformIconImage", () => {
  it("tells image URLs from Iconify names", () => {
    expect(isPlatformIconImage("https://cdn.example.com/ps5.png")).toBe(true);
    expect(isPlatformIconImage("/icons/pc.png")).toBe(true);
    expect(isPlatformIconImage("simple-icons:playstation")).toBe(false);
  });
});
