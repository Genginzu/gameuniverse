import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import type { SyncJob } from "@/types/esport-sync";

interface CapturedOptions {
  refreshInterval: number;
  onSuccess: (data: { jobs: SyncJob[] }) => void;
}

const swr = vi.hoisted(() => ({ calls: [] as CapturedOptions[] }));

vi.mock("swr", () => ({
  default: (_key: string, options: CapturedOptions) => {
    swr.calls.push(options);
    return { data: undefined, mutate: vi.fn() };
  },
}));

const { useEsportSyncJobs } = await import("@/hooks/useEsportSyncJobs");

const job = (status: SyncJob["status"]) => ({ id: "job-1", status }) as SyncJob;
const latestOptions = () => swr.calls[swr.calls.length - 1];

beforeEach(() => {
  swr.calls.length = 0;
});

describe("useEsportSyncJobs", () => {
  it("starts polling once a fetch returns an active job, then stops when it ends", () => {
    renderHook(() => useEsportSyncJobs(() => {}));
    expect(latestOptions().refreshInterval).toBe(0);

    act(() => latestOptions().onSuccess({ jobs: [job("running")] }));
    expect(latestOptions().refreshInterval).toBeGreaterThan(0);

    act(() => latestOptions().onSuccess({ jobs: [job("completed")] }));
    expect(latestOptions().refreshInterval).toBe(0);
  });
});
