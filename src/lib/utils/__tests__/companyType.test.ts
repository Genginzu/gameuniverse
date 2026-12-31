import { describe, it, expect } from "vitest";
import { companyTypeFromRoles, mergeCompanyTypes } from "@/lib/utils/companyType";

describe("companyTypeFromRoles", () => {
  it("maps a single role to that role", () => {
    expect(companyTypeFromRoles({ developer: true, publisher: false })).toBe("developer");
    expect(companyTypeFromRoles({ developer: false, publisher: true })).toBe("publisher");
  });

  it("returns both when the company holds both roles", () => {
    expect(companyTypeFromRoles({ developer: true, publisher: true })).toBe("both");
  });

  it("never returns null, falling back to the column default", () => {
    expect(companyTypeFromRoles({})).toBe("both");
  });
});

describe("mergeCompanyTypes", () => {
  it("keeps a type seen twice", () => {
    expect(mergeCompanyTypes("developer", "developer")).toBe("developer");
  });

  it("widens to both when the roles differ", () => {
    expect(mergeCompanyTypes("developer", "publisher")).toBe("both");
    expect(mergeCompanyTypes("both", "publisher")).toBe("both");
  });
});
