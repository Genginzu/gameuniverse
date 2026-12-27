import { describe, it, expect } from "vitest";
import { resolve } from "node:path";
import { analyzeClientNamespaces } from "../../../scripts/dev/i18n-client-namespaces";
import { CLIENT_NAMESPACES } from "@/i18n/client-namespaces";
import { pickClientMessages } from "@/i18n/client-messages";

const analysis = analyzeClientNamespaces(resolve(import.meta.dir, "../../.."));

describe("CLIENT_NAMESPACES (on failure: bun scripts/dev/i18n-client-namespaces.ts --write)", () => {
  it("has a scope for every route section", () => {
    const missingScopes = Object.keys(analysis.scopes).filter(
      (scope) => !(scope in CLIENT_NAMESPACES)
    );
    expect(missingScopes).toEqual([]);
  });

  it("sends every namespace a route section renders client-side", () => {
    const missing = Object.entries(analysis.scopes).flatMap(([scope, required]) => {
      const provided: readonly string[] =
        CLIENT_NAMESPACES[scope as keyof typeof CLIENT_NAMESPACES] ?? [];
      return required.filter((ns) => !provided.includes(ns)).map((ns) => `${scope}: ${ns}`);
    });
    expect(missing).toEqual([]);
  });

  it("only lists namespaces that exist in the dictionaries", () => {
    const unknown = Object.values(CLIENT_NAMESPACES)
      .flat()
      .filter((ns) => !analysis.knownNamespaces.includes(ns));
    expect(unknown).toEqual([]);
  });
});

describe("pickClientMessages", () => {
  const messages = { common: { ok: "OK" }, games: { title: "Jeux" }, admin: { title: "Admin" } };

  it("keeps only the namespaces of the scope", () => {
    const picked = pickClientMessages(messages, "root");
    expect(picked).toEqual({ common: { ok: "OK" } });
  });

  it("limits the admin scope to the namespaces its pages use", () => {
    const picked = pickClientMessages(messages, "admin");
    expect(picked).toHaveProperty("admin");
    expect(picked).not.toHaveProperty("games");
  });
});
