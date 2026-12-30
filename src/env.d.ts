/// <reference types="astro/client" />
/// <reference types="@cloudflare/workers-types" />

declare const __GA4_ID__: string;
declare const __INQUIRIES_OPEN__: boolean;
declare const __PARTNERS__: Record<import('./lib/affiliate').AffiliatePartner, boolean>;

type RuntimeEnv = {
  DB: D1Database;
  PUBLIC_SITE_URL: string;
  PUBLIC_TURNSTILE_SITE_KEY: string;
  TURNSTILE_SECRET_KEY: string;
  IP_HASH_SALT: string;
  TELEGRAM_BOT_TOKEN: string;
  TELEGRAM_ADMIN_CHAT_ID: string;
};
type CloudflareRuntime = import('@astrojs/cloudflare').Runtime<RuntimeEnv>;
declare namespace App {
  interface Locals extends CloudflareRuntime {}
}
