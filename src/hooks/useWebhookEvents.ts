/**
 * SWR hook for fetching IGDB webhook events with pagination and filters.
 */

import useSWR from "swr";
import type {
  WebhookEventWithDetails,
  WebhookEventType,
  WebhookEventStatus,
} from "@/types/webhooks";

interface WebhookEventsFilters {
  entityType?: string;
  eventType?: WebhookEventType;
  status?: WebhookEventStatus;
  notImported?: boolean;
  page?: number;
  limit?: number;
}

interface WebhookEventsResponse {
  events: WebhookEventWithDetails[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

const IN_FLIGHT_POLL_MS = 10_000;
// Override conflicts leave events "received" for good: only fresh ones are still in flight.
const RECEIVED_IN_FLIGHT_MS = 2 * 60_000;

function isInFlight(event: WebhookEventWithDetails, now: number): boolean {
  if (event.status === "processing") return true;
  if (event.status !== "received") return false;
  return now - new Date(event.created_at).getTime() < RECEIVED_IN_FLIGHT_MS;
}

/** Polls only while a listed event is still being processed. */
export function webhookEventsRefreshInterval(
  latest: WebhookEventsResponse | undefined,
  now: number = Date.now()
): number {
  const events = latest?.events ?? [];
  return events.some((event) => isInFlight(event, now)) ? IN_FLIGHT_POLL_MS : 0;
}

function buildUrl(filters: WebhookEventsFilters): string {
  const params = new URLSearchParams();
  if (filters.entityType) params.set("entityType", filters.entityType);
  if (filters.eventType) params.set("eventType", filters.eventType);
  if (filters.status) params.set("status", filters.status);
  if (filters.notImported) params.set("notImported", "true");
  if (filters.page) params.set("page", String(filters.page));
  if (filters.limit) params.set("limit", String(filters.limit));
  return `/api/admin/webhooks/events?${params.toString()}`;
}

export function useWebhookEvents(filters: WebhookEventsFilters = {}) {
  const url = buildUrl(filters);
  const { data, error, isLoading, mutate } = useSWR<WebhookEventsResponse>(url, {
    refreshInterval: (latest) => webhookEventsRefreshInterval(latest),
  });

  return {
    events: data?.events ?? [],
    pagination: data?.pagination ?? { page: 1, limit: 20, total: 0, totalPages: 0 },
    loading: isLoading,
    error,
    refresh: mutate,
  };
}
