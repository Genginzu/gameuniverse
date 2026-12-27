import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { PlatformRow } from "@/components/settings/PlatformRow";
import type { LinkedPlatform } from "@/types/linked-platforms";
import type { LibrarySyncJob } from "@/types/library-sync";

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
  useFormatter: () => ({ relativeTime: () => "5 minutes ago" }),
}));

const t = (key: string, values?: Record<string, string | number>) =>
  values ? `${key}:${JSON.stringify(values)}` : key;

const linkedSteam: LinkedPlatform = {
  id: "lp-1",
  playerId: "p-1",
  platform: "steam",
  platformUsername: "gordon",
  platformAvatarUrl: null,
  authType: "oauth",
  externalId: "765",
  tokenExpiresAt: null,
  isPublic: true,
  lastSyncedAt: "2026-12-01T10:00:00Z",
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
};

function renderRow(overrides: Partial<Parameters<typeof PlatformRow>[0]> = {}) {
  const props = {
    platform: "steam" as const,
    linked: null,
    isEditing: false,
    editValue: "",
    saving: false,
    syncing: false,
    t,
    onStartEdit: vi.fn(),
    onCancelEdit: vi.fn(),
    onEditValueChange: vi.fn(),
    onSaveManual: vi.fn(),
    onConnectPsn: vi.fn(),
    onSyncLibrary: vi.fn(),
    onToggleVisibility: vi.fn(),
    onRemove: vi.fn(),
    ...overrides,
  };
  render(<PlatformRow {...props} />);
  return props;
}

function job(overrides: Partial<LibrarySyncJob>): LibrarySyncJob {
  return {
    status: "running",
    phase: "matching",
    total: 10,
    processed: 4,
    imported: 0,
    matched: 0,
    currentItem: null,
    errorMessage: null,
    privateProfile: false,
    ...overrides,
  } as LibrarySyncJob;
}

describe("PlatformRow", () => {
  it("shows the not-linked state with a single connect action", () => {
    renderRow();
    expect(screen.getByText("notLinked")).toBeInTheDocument();
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });

  it("shows the username and a localized last-sync time when linked", () => {
    renderRow({ linked: linkedSteam });
    expect(screen.getByText("gordon")).toBeInTheDocument();
    expect(screen.getByText('lastSyncedAt:{"when":"5 minutes ago"}')).toBeInTheDocument();
  });

  it("syncs a syncable platform from the sync button", () => {
    const props = renderRow({ linked: linkedSteam });
    fireEvent.click(screen.getByTitle("syncLibrary"));
    expect(props.onSyncLibrary).toHaveBeenCalledWith("steam");
  });

  it("disables the sync button while a job is running", () => {
    renderRow({ linked: linkedSteam, job: job({}) });
    expect(screen.getByTitle("syncLibrary")).toBeDisabled();
    expect(screen.getByText('syncCount:{"processed":4,"total":10}')).toBeInTheDocument();
  });

  it("shows the sync failure message", () => {
    renderRow({ linked: linkedSteam, job: job({ status: "failed", errorMessage: "boom" }) });
    expect(screen.getByText('syncFailed:{"error":"boom"}')).toBeInTheDocument();
  });

  it("saves a manual username on Enter while editing", () => {
    const props = renderRow({ platform: "gog", isEditing: true, editValue: "me" });
    fireEvent.keyDown(screen.getByPlaceholderText("usernamePlaceholder"), { key: "Enter" });
    expect(props.onSaveManual).toHaveBeenCalled();
    expect(props.onConnectPsn).not.toHaveBeenCalled();
  });

  it("connects PSN instead of saving when editing the NPSSO token", () => {
    const props = renderRow({ platform: "playstation", isEditing: true, editValue: "tok" });
    fireEvent.keyDown(screen.getByPlaceholderText("npssoPlaceholder"), { key: "Enter" });
    expect(props.onConnectPsn).toHaveBeenCalled();
  });
});
