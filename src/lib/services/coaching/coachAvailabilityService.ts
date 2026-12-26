/** Weekly availabilities of the current coach: list and create. */
import "server-only";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnySupabase = any;

export interface AvailabilityInput {
  dayOfWeek?: unknown;
  startTime?: unknown;
  endTime?: unknown;
  timezone?: unknown;
  isRecurring?: unknown;
  specificDate?: unknown;
}

export type AvailabilityQueryResult<T> = { ok: true; value: T } | { ok: false; error: unknown };

function mapAvailability(row: AnySupabase) {
  return {
    id: row.id,
    coachId: row.coach_id,
    dayOfWeek: row.day_of_week,
    startTime: row.start_time,
    endTime: row.end_time,
    timezone: row.timezone,
    isRecurring: row.is_recurring,
    specificDate: row.specific_date,
    isActive: row.is_active,
    createdAt: row.created_at,
  };
}

export async function listCoachAvailabilities(
  supabase: AnySupabase,
  coachId: string
): Promise<AvailabilityQueryResult<ReturnType<typeof mapAvailability>[]>> {
  const { data, error } = await supabase
    .from("coach_availabilities")
    .select("*")
    .eq("coach_id", coachId)
    .order("day_of_week")
    .order("start_time");

  if (error) return { ok: false, error };
  return { ok: true, value: (data || []).map(mapAvailability) };
}

export async function createCoachAvailability(
  supabase: AnySupabase,
  coachId: string,
  input: AvailabilityInput
): Promise<AvailabilityQueryResult<ReturnType<typeof mapAvailability>>> {
  const { dayOfWeek, startTime, endTime, timezone, isRecurring, specificDate } = input;
  const { data, error } = await supabase
    .from("coach_availabilities")
    .insert({
      coach_id: coachId,
      day_of_week: dayOfWeek,
      start_time: startTime,
      end_time: endTime,
      timezone: timezone ?? "Europe/Paris",
      is_recurring: isRecurring ?? true,
      specific_date: specificDate ?? null,
    })
    .select()
    .single();

  if (error) return { ok: false, error };
  return { ok: true, value: mapAvailability(data) };
}
