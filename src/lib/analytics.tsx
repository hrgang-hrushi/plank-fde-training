import { after, connection } from "next/server";
import { Suspense } from "react";
import { config } from "@/lib/config";
import type { Priority, Status, Team } from "@/lib/requests/schema";
import { visitorId } from "@/lib/visitor";

/**
 * The intake funnel, in order. Names are snake_case; properties name records
 * (ids, team, status) and never a person, a title or free text.
 */
export type EventProperties = {
  request_form_viewed: Record<string, never>;
  request_submitted: {
    requestId: string;
    team: Team;
    priority: Priority;
    channel?: "api";
  };
  request_investigated: { requestId: string; dollars: number };
  request_viewed: { requestId: string; team: Team; status: Status };
  request_status_changed: {
    requestId: string;
    team: Team;
    from: Status;
    to: Status;
  };
};
export type EventName = keyof EventProperties;

type PostHogConfig = { key: string; host: string };
type Fetcher = (url: string, init: RequestInit) => Promise<Response>;

const SEND_TIMEOUT_MS = 5_000;
const ANONYMOUS = "anonymous";

/**
 * The current time from the high-resolution clock. Next.js treats reading
 * Date.now() during a prerender as an error; the timing API is allowed for
 * telemetry like this.
 */
function currentTime(): Date {
  return new Date(performance.timeOrigin + performance.now());
}

/** The request PostHog's capture endpoint expects for one event. */
export function captureRequest(
  posthog: PostHogConfig,
  event: string,
  distinctId: string,
  properties: Record<string, unknown>,
  now: Date = currentTime(),
): { url: string; init: RequestInit } {
  return {
    url: new URL("/i/v0/e/", posthog.host).toString(),
    init: {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        api_key: posthog.key,
        event,
        distinct_id: distinctId,
        timestamp: now.toISOString(),
        properties: { ...properties, $process_person_profile: false },
      }),
    },
  };
}

/** Sends one event. Never throws: analytics must not break the product. */
export async function sendEvent(
  posthog: PostHogConfig,
  event: string,
  distinctId: string,
  properties: Record<string, unknown>,
  fetcher: Fetcher = fetch,
): Promise<void> {
  const { url, init } = captureRequest(posthog, event, distinctId, properties);
  try {
    const response = await fetcher(url, {
      ...init,
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
    if (!response.ok) {
      console.error(
        `[analytics] ${event}: PostHog answered ${response.status}`,
      );
    }
  } catch (error) {
    console.error(`[analytics] ${event}: could not reach PostHog`, error);
  }
}

/**
 * Records an event for the current visitor, after the response is sent.
 * Call it from Server Actions and Server Components (inside Suspense, since
 * it reads the visitor cookie). Does nothing without POSTHOG_KEY.
 */
export async function track<E extends EventName>(
  event: E,
  properties: EventProperties[E],
): Promise<void> {
  const posthog = config.posthog;
  if (!posthog) return;
  // Wait for a real request. A prerender, including a prefetch of a page
  // the visitor may never open, never gets past this line, so it is never
  // counted as a view.
  await connection();
  const visitor = (await visitorId()) ?? ANONYMOUS;
  after(() => sendEvent(posthog, event, visitor, properties));
}

async function TrackEvent<E extends EventName>({
  event,
  properties,
}: {
  event: E;
  properties: EventProperties[E];
}) {
  await track(event, properties);
  return null;
}

/** Renders nothing; records a page-view event when the page is served. */
export function Track<E extends EventName>(props: {
  event: E;
  properties: EventProperties[E];
}) {
  return (
    <Suspense fallback={null}>
      <TrackEvent {...props} />
    </Suspense>
  );
}
