export type CompanyType = "developer" | "publisher" | "both";

/** Company type implied by IGDB involved-company flags; no single role means "both" (DB default). */
export function companyTypeFromRoles(roles: {
  developer?: boolean | null;
  publisher?: boolean | null;
}): CompanyType {
  if (roles.developer && !roles.publisher) return "developer";
  if (roles.publisher && !roles.developer) return "publisher";
  return "both";
}

/** Type of a company seen with two roles, e.g. developer on one game and publisher on another. */
export function mergeCompanyTypes(current: CompanyType, next: CompanyType): CompanyType {
  return current === next ? current : "both";
}
