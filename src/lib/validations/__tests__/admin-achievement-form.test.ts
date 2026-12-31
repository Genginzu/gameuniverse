import { describe, it, expect } from "vitest";
import {
  ACHIEVEMENT_VALIDATION_KEYS,
  achievementQuerySchema,
  achievementValidationKey,
  adminAchievementFormSchema,
} from "@/lib/validations/admin-achievement-form";
import frMessages from "@/messages/fr.json";
import enMessages from "@/messages/en.json";

const VALID = {
  key: "first_game",
  category: "library",
  tier: "bronze",
  threshold: 1,
  xpValue: 10,
  icon: "lucide:trophy",
  nameFr: "Premier jeu",
  nameEn: "First game",
  descriptionFr: "Ajoutez votre premier jeu",
  descriptionEn: "Add your first game",
  sortOrder: 0,
};

function issueFor(data: object, field: string): string | undefined {
  const result = adminAchievementFormSchema.safeParse(data);
  if (result.success) return undefined;
  return result.error.issues.find((issue) => issue.path[0] === field)?.message;
}

describe("adminAchievementFormSchema issue messages", () => {
  it("reports translation keys instead of French sentences", () => {
    expect(issueFor({ ...VALID, key: "" }, "key")).toBe("keyRequired");
    expect(issueFor({ ...VALID, key: "1abc" }, "key")).toBe("keyFormat");
    expect(issueFor({ ...VALID, nameEn: "   " }, "nameEn")).toBe("nameRequired");
    expect(issueFor({ ...VALID, sortOrder: -1 }, "sortOrder")).toBe("sortOrderInvalid");
  });

  it("rejects keys longer than the 50-character column", () => {
    expect(issueFor({ ...VALID, key: `a${"b".repeat(49)}` }, "key")).toBeUndefined();
    expect(issueFor({ ...VALID, key: `a${"b".repeat(50)}` }, "key")).toBe("keyTooLong");
  });

  it("reports an emptied number input (NaN) as an invalid value", () => {
    expect(issueFor({ ...VALID, threshold: Number.NaN }, "threshold")).toBe("thresholdInvalid");
    expect(issueFor({ ...VALID, xpValue: Number.NaN }, "xpValue")).toBe("xpValueInvalid");
    expect(issueFor({ ...VALID, sortOrder: Number.NaN }, "sortOrder")).toBe("sortOrderInvalid");
  });

  it("maps unknown messages to the generic key", () => {
    expect(achievementValidationKey("keyFormat")).toBe("keyFormat");
    expect(achievementValidationKey("Expected string")).toBe("invalid");
  });

  it("has a French and English text for every key", () => {
    const fr = frMessages.adminAchievements.form.validation as Record<string, string>;
    const en = enMessages.adminAchievements.form.validation as Record<string, string>;
    for (const key of [...ACHIEVEMENT_VALIDATION_KEYS, "invalid"]) {
      expect(fr[key], key).toBeTruthy();
      expect(en[key], key).toBeTruthy();
    }
  });
});

describe("achievementQuerySchema", () => {
  it("keeps the requested locale and falls back to fr for unknown ones", () => {
    expect(achievementQuerySchema.parse({ locale: "en" }).locale).toBe("en");
    expect(achievementQuerySchema.parse({ locale: "de" }).locale).toBe("fr");
    expect(achievementQuerySchema.parse({}).locale).toBe("fr");
  });
});
