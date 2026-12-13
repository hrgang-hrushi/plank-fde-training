// The only module that reads process.env. Everything else imports from here.
// `||` (not `??`) so an empty variable falls back too.
const redisUrl =
  process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const redisToken =
  process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

export const config = {
  environment: process.env.VERCEL_ENV || "development",
  isVercel: Boolean(process.env.VERCEL),
  commit: (process.env.VERCEL_GIT_COMMIT_SHA || "local").slice(0, 7),
  // Upstash Redis, added through the Vercel Marketplace. Without it, requests
  // are kept in memory, which is fine locally but not shared between functions.
  redis: redisUrl && redisToken ? { url: redisUrl, token: redisToken } : null,
};
