import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { AdminLayout } from "../AdminLayout";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import type { AdminUser } from "@/types/admin-auth";

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ signOut: vi.fn() }) }));
vi.mock("../AdminSidebar", () => ({
  default: ({ user, sidebarOpen }: { user: { role: string }; sidebarOpen: boolean }) => (
    <nav id="admin-mobile-sidebar" data-open={String(sidebarOpen)}>
      sidebar:{user.role}
    </nav>
  ),
}));
vi.mock("@/components/shared/LanguageSwitcher", () => ({ LanguageSwitcher: () => null }));
vi.mock("@/components/shared/Footer", () => ({ default: () => null }));

const ADMIN: AdminUser = { id: "user-1", email: "a@b.c", role: "admin" };

function PermissionProbe() {
  const { user, canDelete } = useAdminAuth();
  return <p>{`probe:${user?.id}:${String(canDelete)}`}</p>;
}

function renderLayout(user: AdminUser = ADMIN) {
  return render(
    <AdminLayout user={user}>
      <p>admin-content</p>
      <PermissionProbe />
    </AdminLayout>
  );
}

describe("AdminLayout", () => {
  it("renders the content on first paint, without waiting for client auth", () => {
    renderLayout();
    expect(screen.getByText("admin-content")).toBeInTheDocument();
    expect(screen.queryByText("loading")).not.toBeInTheDocument();
  });

  it("passes the server-resolved user to the sidebar", () => {
    renderLayout({ ...ADMIN, role: "contributor" });
    expect(screen.getByText("sidebar:contributor")).toBeInTheDocument();
  });

  it("exposes the user and permissions to useAdminAuth", () => {
    const { unmount } = renderLayout();
    expect(screen.getByText("probe:user-1:true")).toBeInTheDocument();
    unmount();

    renderLayout({ ...ADMIN, role: "contributor" });
    expect(screen.getByText("probe:user-1:false")).toBeInTheDocument();
  });

  it("locks page scroll while mounted and restores it on unmount", () => {
    const { unmount } = renderLayout();
    expect(document.body.style.overflow).toBe("hidden");
    unmount();
    expect(document.body.style.overflow).toBe("");
  });

  it("toggles the mobile sidebar from its button", () => {
    renderLayout();
    const sidebar = () => screen.getByText("sidebar:admin");
    expect(sidebar()).toHaveAttribute("data-open", "false");

    fireEvent.click(screen.getByRole("button", { name: "openSidebar" }));
    expect(sidebar()).toHaveAttribute("data-open", "true");

    fireEvent.click(screen.getByRole("button", { name: "closeSidebar" }));
    expect(sidebar()).toHaveAttribute("data-open", "false");
  });
});
