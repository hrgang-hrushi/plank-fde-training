// The only module that reads process.env. Everything else imports from here.
// `||` (not `??`) so an empty variable falls back too.
export const config = {
  environment: process.env.VERCEL_ENV || "development",
  commit: (process.env.VERCEL_GIT_COMMIT_SHA || "local").slice(0, 7),
};
