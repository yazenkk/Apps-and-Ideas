export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  WRITE_LIMITER?: RateLimit;
  READ_LIMITER?: RateLimit;
  SITE_URL: string;
  EMAIL_FROM: string;
  TURNSTILE_SECRET?: string;
  RESEND_API_KEY?: string;
  OWNER_EMAIL?: string;
  DEV_MODE?: string;
}
