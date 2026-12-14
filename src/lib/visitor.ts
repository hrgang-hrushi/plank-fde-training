/**
 * The cookie that holds an anonymous visitor id (a random UUID), set by
 * src/proxy.ts. Analytics uses it as PostHog's distinct_id; it identifies a
 * browser, not a person.
 */
export const VISITOR_COOKIE = "workbot_visitor";
export const VISITOR_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;
