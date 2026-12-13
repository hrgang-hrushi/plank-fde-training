// The only module that reads process.env. Everything else imports from here.
// `||` (not `??`) so an empty variable falls back too.
type RedisCredentials = { url: string; token: string };

/** The first complete URL + token pair, so credentials are never mixed. */
function redisCredentials(): RedisCredentials | null {
  const pairs = [
    [process.env.KV_REST_API_URL, process.env.KV_REST_API_TOKEN],
    [process.env.UPSTASH_REDIS_REST_URL, process.env.UPSTASH_REDIS_REST_TOKEN],
  ];
  for (const [url, token] of pairs) {
    if (url && token) return { url, token };
  }
  return null;
}

export const config = {
  environment: process.env.VERCEL_ENV || "development",
  isVercel: Boolean(process.env.VERCEL),
  commit: (process.env.VERCEL_GIT_COMMIT_SHA || "local").slice(0, 7),
  // Upstash Redis, added through the Vercel Marketplace. Without it, requests
  // are kept in memory, which is fine locally but not shared between functions.
  redis: redisCredentials(),
};
