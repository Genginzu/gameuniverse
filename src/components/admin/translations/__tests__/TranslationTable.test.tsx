import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { TranslationTable } from "@/components/admin/translations/TranslationTable";
import type { TranslationMissingItem, PaginationInfo } from "@/types/admin-translations";

// Mock i18n navigation
const mockPush = vi.fn();
vi.mock("@/i18n/navigation", () => ({
  Link: ({
    href,
    children,
    className,
  }: {
    href: string | object;
    children: React.ReactNode;
    className?: string;
  }) => {
    const hrefStr = typeof href === "string" ? href : JSON.stringify(href);
    return React.createElement("a", { href: hrefStr, className }, children);
  },
  useRouter: () => ({ push: mockPush }),
}));

const mockNextPush = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mockNextPush }) }));

function makeItem(overrides: Partial<TranslationMissingItem> = {}): TranslationMissingItem {
  return {
    entityId: "uuid-1",
    identifier: "the-legend-of-zelda",
    sourceText: { title: "The Legend of Zelda", description: "An adventure game" },
    sourceLang: "en",
    missingLangs: ["fr"],
    ...overrides,
  };
}

const basePagination: PaginationInfo = {
  currentPage: 1,
  totalPages: 1,
  totalCount: 1,
  limit: 20,
  hasNextPage: false,
  hasPreviousPage: false,
};

function makeProps(overrides: Record<string, unknown> = {}) {
  return {
    items: [makeItem()],
    pagination: basePagination,
    pageSize: 20,
    onPageSizeChange: vi.fn(),
    isBatchRunning: false,
    onTranslateSelection: vi.fn(),
    selectedIds: new Set<string>(),
    onToggleSelect: vi.fn(),
    onSelectAll: vi.fn(),
    onClearSelection: vi.fn(),
    onTranslate: vi.fn(),
    onTranslateAndReview: vi.fn(),
    rowHref: (item: TranslationMissingItem) => `/admin/translations/games/${item.entityId}`,
    buildPageUrl: (page: number) => ({
      pathname: "/admin/translations/games",
      query: page > 1 ? { page: String(page) } : {},
    }),
    buildSearchUrl: (q: string) => ({
      pathname: "/admin/translations/games",
      query: q ? { search: q } : {},
    }),
    currentSearch: "",
    isLoading: false,
    translatingIds: new Set<string>(),
    ...overrides,
  };
}

describe("TranslationTable", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders the search input", () => {
    render(<TranslationTable {...makeProps()} />);
    expect(screen.getByPlaceholderText("table.searchPlaceholder")).toBeInTheDocument();
  });

  it("renders table headers", () => {
    render(<TranslationTable {...makeProps()} />);
    expect(screen.getByText("table.source")).toBeInTheDocument();
    expect(screen.getByText("table.sourceLang")).toBeInTheDocument();
    expect(screen.getByText("table.missingLangs")).toBeInTheDocument();
    expect(screen.getByText("table.actions")).toBeInTheDocument();
  });

  it("renders items via TranslationTableRow", () => {
    render(<TranslationTable {...makeProps()} />);
    expect(screen.getByText("The Legend of Zelda")).toBeInTheDocument();
    expect(screen.getByText("the-legend-of-zelda")).toBeInTheDocument();
  });

  it("shows skeleton rows when loading", () => {
    render(<TranslationTable {...makeProps({ isLoading: true, items: [] })} />);
    expect(screen.queryByText("The Legend of Zelda")).not.toBeInTheDocument();
  });

  it("shows the 'nothing to translate' empty state on the missing tab", () => {
    render(<TranslationTable {...makeProps({ items: [] })} />);
    expect(screen.getByText("table.noMissing")).toBeInTheDocument();
  });

  it("shows the 'nothing translated' empty state on the complete tab", () => {
    render(<TranslationTable {...makeProps({ status: "complete", items: [] })} />);
    expect(screen.getByText("table.noComplete")).toBeInTheDocument();
  });

  it("hides selection and bulk translate actions on the complete tab", () => {
    render(<TranslationTable {...makeProps({ status: "complete" })} />);
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(screen.queryByText("buttons.translateSelection")).not.toBeInTheDocument();
    expect(screen.getByText("table.status")).toBeInTheDocument();
    expect(screen.getByText("buttons.edit")).toBeInTheDocument();
  });

  it("opens the entity editor from the edit button on the complete tab", () => {
    render(<TranslationTable {...makeProps({ status: "complete" })} />);
    fireEvent.click(screen.getByText("buttons.edit"));
    expect(mockNextPush).toHaveBeenCalledWith("/admin/translations/games/uuid-1");
  });

  it("navigates to search URL when Enter is pressed in search input", () => {
    render(<TranslationTable {...makeProps()} />);
    const input = screen.getByPlaceholderText("table.searchPlaceholder");
    fireEvent.change(input, { target: { value: "zelda" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/admin/translations/games",
      query: { search: "zelda" },
    });
  });

  it("disables 'Translate selection' until a row is checked", () => {
    render(<TranslationTable {...makeProps()} />);
    expect(screen.getByText("buttons.translateSelection").closest("button")).toBeDisabled();
  });

  it("translates the checked rows through onTranslateSelection", () => {
    const onTranslateSelection = vi.fn();
    render(
      <TranslationTable
        {...makeProps({ selectedIds: new Set(["uuid-1"]), onTranslateSelection })}
      />
    );
    const button = screen.getByText("buttons.translateSelection").closest("button")!;
    expect(button).toBeEnabled();
    fireEvent.click(button);
    expect(onTranslateSelection).toHaveBeenCalledTimes(1);
  });

  it("locks the selection button while a selection is being translated", () => {
    render(
      <TranslationTable
        {...makeProps({ selectedIds: new Set(["uuid-1"]), isBatchRunning: true })}
      />
    );
    expect(screen.getByText("buttons.translateSelection").closest("button")).toBeDisabled();
  });

  it("offers 20 to 100 rows per page and reports the chosen size", () => {
    const onPageSizeChange = vi.fn();
    render(<TranslationTable {...makeProps({ onPageSizeChange })} />);
    const select = screen.getByLabelText("table.pageSize") as HTMLSelectElement;
    expect([...select.options].map((o) => o.value)).toEqual(["20", "40", "60", "80", "100"]);
    fireEvent.change(select, { target: { value: "60" } });
    expect(onPageSizeChange).toHaveBeenCalledWith(60);
  });

  it("calls onSelectAll when select-all checkbox is checked", () => {
    const onSelectAll = vi.fn();
    render(<TranslationTable {...makeProps({ onSelectAll })} />);
    const checkboxes = screen.getAllByRole("checkbox");
    fireEvent.click(checkboxes[0]);
    expect(onSelectAll).toHaveBeenCalledWith(["uuid-1"]);
  });

  it("calls onClearSelection when all items are already selected", () => {
    const onClearSelection = vi.fn();
    render(
      <TranslationTable {...makeProps({ selectedIds: new Set(["uuid-1"]), onClearSelection })} />
    );
    const checkboxes = screen.getAllByRole("checkbox");
    fireEvent.click(checkboxes[0]);
    expect(onClearSelection).toHaveBeenCalled();
  });

  it("renders pagination links when totalPages > 1", () => {
    const pagination: PaginationInfo = { ...basePagination, totalPages: 3, hasNextPage: true };
    render(<TranslationTable {...makeProps({ pagination })} />);
    expect(screen.getByText("table.page")).toBeInTheDocument();
    // next-intl Link receives an object href; the mock renders it as [object Object]
    // Just verify the link exists
    const nextLink = screen.getByText("table.next").closest("a");
    expect(nextLink).toBeInTheDocument();
  });

  it("does not render pagination when totalPages is 1", () => {
    render(<TranslationTable {...makeProps()} />);
    expect(screen.queryByText("table.previous")).not.toBeInTheDocument();
  });

  it("renders previous link when hasPreviousPage", () => {
    const pagination: PaginationInfo = {
      ...basePagination,
      currentPage: 2,
      totalPages: 3,
      hasNextPage: true,
      hasPreviousPage: true,
    };
    render(<TranslationTable {...makeProps({ pagination })} />);
    const prevLink = screen.getByText("table.previous").closest("a");
    expect(prevLink).toBeInTheDocument();
  });
});
