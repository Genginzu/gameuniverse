import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";

import { AdminDesktopNav } from "../AdminDesktopNav";
import { ADMIN_RAIL_STORAGE_KEY } from "@/hooks/useAdminRailState";
import type { AdminUser } from "@/types/admin-auth";

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("next-themes", () => ({ useTheme: () => ({ theme: "dark", setTheme: vi.fn() }) }));
vi.mock("@/i18n/navigation", () => ({
  usePathname: () => "/admin/genres",
  Link: ({
    children,
    href,
    onClick,
    "aria-current": ariaCurrent,
  }: {
    children: React.ReactNode;
    href: string;
    onClick?: () => void;
    "aria-current"?: "page";
  }) => (
    <a href={href} onClick={onClick} aria-current={ariaCurrent}>
      {children}
    </a>
  ),
}));

const USER = { id: "user-1", email: "boss@example.com", role: "admin" } as AdminUser;

function renderNav() {
  render(<AdminDesktopNav user={USER} signOut={vi.fn()} />);
}

describe("AdminDesktopNav", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("highlights the category of the current page while the sub-sidebar is closed", () => {
    renderNav();
    expect(screen.getByRole("button", { name: "nav.gamesCategory" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    expect(screen.queryByRole("link", { name: "nav.genres" })).toBeNull();
  });

  it("opens a category's sub-sidebar from the rail and closes it on a second click", () => {
    renderNav();
    const tools = screen.getByRole("button", { name: "nav.toolsCategory" });

    fireEvent.click(tools);
    expect(screen.getByRole("link", { name: "nav.webhooks" })).toHaveAttribute(
      "href",
      "/admin/webhooks"
    );
    expect(tools).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(tools);
    expect(screen.queryByRole("link", { name: "nav.webhooks" })).toBeNull();
  });

  it("marks the current page link and closes the sub-sidebar after navigating", () => {
    renderNav();
    fireEvent.click(screen.getByRole("button", { name: "nav.gamesCategory" }));
    const genres = screen.getByRole("link", { name: "nav.genres" });
    expect(genres).toHaveAttribute("aria-current", "page");

    fireEvent.click(genres);
    expect(screen.queryByRole("link", { name: "nav.genres" })).toBeNull();
  });

  it("closes the sub-sidebar with Escape", () => {
    renderNav();
    fireEvent.click(screen.getByRole("button", { name: "nav.esportCategory" }));
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("link", { name: "nav.esportSync" })).toBeNull();
  });

  it("restores the open category from localStorage", () => {
    window.localStorage.setItem(ADMIN_RAIL_STORAGE_KEY, JSON.stringify("characters"));
    renderNav();
    expect(screen.getByRole("link", { name: "nav.characters" })).toBeInTheDocument();
  });

  it("widens the rail to show the category labels", () => {
    renderNav();
    expect(screen.queryByText("nav.playersCategory")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "nav.railToggle" }));
    expect(screen.getByText("nav.playersCategory")).toBeInTheDocument();
  });
});
