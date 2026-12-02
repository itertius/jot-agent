// Public, non-secret runtime config. Everything is overridable via env so the
// project can be self-hosted under any domain.
export const appUrl = (
  process.env.APP_URL ??
  process.env.BETTER_AUTH_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000")
).replace(/\/$/, "");

export const DEFAULT_TIMEZONE = "Asia/Bangkok";
export const DEFAULT_CURRENCY = "THB";

/** Hosts we are willing to fetch slip images from (SSRF guard). */
export const slipImageHosts = (process.env.SLIP_IMAGE_HOSTS ?? "cdn.discordapp.com,media.discordapp.net")
  .split(",")
  .map((h) => h.trim().toLowerCase())
  .filter(Boolean);

/**
 * Model that reads slips. Default: Claude via Vercel AI Gateway.
 * Set GOOGLE_GENERATIVE_AI_API_KEY to use Google Gemini directly (free tier, no card);
 * then SLIP_MODEL defaults to "google/gemini-flash-latest".
 */
export const slipModel =
  process.env.SLIP_MODEL ??
  (process.env.GOOGLE_GENERATIVE_AI_API_KEY ? "google/gemini-flash-latest" : "anthropic/claude-sonnet-5.5");
export const MAX_SLIP_BYTES = 8 * 1024 * 1024;
