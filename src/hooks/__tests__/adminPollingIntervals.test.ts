import { describe, it, expect } from "vitest";
import { esportJobsRefreshInterval } from "@/hooks/useEsportSyncJobs";
import { webhookEventsRefreshInterval } from "@/hooks/useWebhookEvents";
import type { SyncJob } from "@/types/esport-sync";
import type { WebhookEventWithDetails } from "@/types/webhooks";

const NOW = Date.parse("2026-12-27T12:00:00Z");

function job(status: SyncJob["status"]): SyncJob {
  return { id: status, status } as SyncJob;
}

function event(status: WebhookEventWithDetails["status"], ageMs: number): WebhookEventWithDetails {
  return {
    id: status,
    status,
    created_at: new Date(NOW - ageMs).toISOString(),
  } as WebhookEventWithDetails;
}

describe("esportJobsRefreshInterval", () => {
  it("does not poll without an active job", () => {
    expect(esportJobsRefreshInterval(undefined)).toBe(0);
    expect(esportJobsRefreshInterval({ jobs: [job("completed"), job("failed")] })).toBe(0);
  });

  it("polls while a job is pending or running", () => {
    expect(esportJobsRefreshInterval({ jobs: [job("pending")] })).toBeGreaterThan(0);
    expect(esportJobsRefreshInterval({ jobs: [job("running")] })).toBeGreaterThan(0);
  });
});

describe("webhookEventsRefreshInterval", () => {
  const page = (events: WebhookEventWithDetails[]) => ({
    events,
    pagination: { page: 1, limit: 20, total: events.length, totalPages: 1 },
  });

  it("does not poll when every listed event is settled", () => {
    expect(webhookEventsRefreshInterval(undefined, NOW)).toBe(0);
    expect(webhookEventsRefreshInterval(page([event("processed", 1000)]), NOW)).toBe(0);
  });

  it("polls while an event is processing or freshly received", () => {
    expect(webhookEventsRefreshInterval(page([event("processing", 3_600_000)]), NOW)).toBe(10_000);
    expect(webhookEventsRefreshInterval(page([event("received", 30_000)]), NOW)).toBe(10_000);
  });

  it("ignores events left received for minutes (override conflicts)", () => {
    expect(webhookEventsRefreshInterval(page([event("received", 10 * 60_000)]), NOW)).toBe(0);
  });
});
