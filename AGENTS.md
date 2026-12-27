# AGENTS.md — explorechinatrip.com Engineering & SEO Rules (v2.5 Final)

## 0. Autonomous Execution Protocol
Read `docs/PRD-v2.5.md` and `docs/EXECUTION_PLAN.md` before writing code.
Execute strictly phase-by-phase (Phase 0 -> Phase 1 verify -> Phase 2 -> Phase 3).
Run `npm test && npm run build` at the end of EVERY phase.
Never invent real-world visa rules, holiday dates, port codes, or tour prices from memory.

## 1. Architecture & Runtime (100% Static Pages, 0 SSR, 1 API)
- Framework: Astro 5 + `@astrojs/cloudflare` with `output: 'static'`.
- **ZERO SSR PAGES:** Every HTML page MUST be statically pre-rendered (`prerender = true` by default).
- Set `export const prerender = false` **ONLY** on `src/pages/api/inquiries.ts`.
- All 4 tools run 100% client-side in React islands:
  - Standalone tool (1): `/tools/china-trip-date-planner/`
  - Embedded tools (3):
    1. 240h Transit Checker -> embedded at top of `/visa/240-hour-transit-without-visa/` using `#hash` fragment sharing (NEVER `?query` parameters).
    2. 3% Split-Fee Calculator -> embedded in `/guides/china-payment-apps/`.
    3. Phone Lock & eSIM/VPN Diagnostic -> embedded in `/guides/china-esim-vpn/`.
    4. 30-Pair HSR vs Flight Calculator -> embedded in `/guides/china-high-speed-trains-12306-vs-trip/`.
- Database: Cloudflare D1 (`DB`) with ONLY `migrations/0001_custom_inquiries.sql` (`custom_inquiries` + `submit_rate_limits`). Do NOT add a UGC/crowd-report table in v2.5.

## 2. Non-Negotiable SEO, GEO & Content Rules (16-Page Launch)
- English-only at root `/` (NEVER add `/en/` prefix; keep Astro `prefixDefaultLocale: false` ready for future i18n).
- URLs MUST NOT contain years (`2026`/`2027` in Title/H1/Schema only).
- Exactly 4 clean content directories: `/visa/`, `/guides/`, `/compare/`, `/itineraries/` (plus `/tools/china-trip-date-planner/`, `/plan-your-trip/`, `/methodology/`). Do NOT create a `/tools/` hub page yet (Homepage acts as tool hub in v2.5).
- Anti-cannibalization boundaries:
  - `/visa/us-citizens-china/` is the primary US passport decision hub; `/visa/china-visa-free-countries/`, `/visa/240-hour-transit-without-visa/`, and `/visa/hainan-visa-free-guangzhou-transit/` link to it for US travelers.
  - `/visa/240-hour-transit-without-visa/` combines rules + embedded checker in ONE URL (zero query strings; `#hash` only).
  - `/guides/essential-china-apps-and-tickets/` covers booking rules and links to `/tools/china-trip-date-planner/` for release countdowns.
  - `/compare/china-hotels-for-foreigners/` focuses primarily on foreign-guest hotel rules, with Trip.com vs Booking.com as one section inside the page.
- Anti-template & E-E-A-T guardrails:
  - Do NOT stamp every MDX article with an identical rigid "Summary -> Table -> FAQ" boilerplate. Vary section rhythm naturally according to traveler intent, and include concrete failure boundaries, real decision trade-offs, or official checklists on every page.
  - Do NOT pad pages to hit artificial word counts.
  - Keep `verifiedDate` and `dateModified` aligned when substantive updates happen.
  - Display visible official source links in page body (not only in JSON-LD).
  - `/methodology/` MUST include real editorial/author identity placeholders, 12367 hotline, 48h correction pledge, local operator contributor disclosure, and zero affiliate ads.
- Schema rules:
  - Global: `Organization` (`@id: "https://explorechinatrip.com/methodology/#org"`) + `BreadcrumbList`.
  - `/tools/china-trip-date-planner/`: `WebApplication` (`price: "0"`, NO fabricated ratings).
  - `/compare/*`: NEVER use `Product` or fabricated `AggregateRating`.
  - `llms.txt`: auto-generated at build time with zero ongoing maintenance cost.

## 3. Monetization Separation & Legal Compliance
- Strict track separation via `pageMonetizationMode`:
  - `affiliate_only` pages (e.g., hotels, eSIM, payment, Great Wall): do NOT show custom trip inquiry banners.
  - `inquiry_only` pages (private guide cost, 10-day itinerary): NO affiliate card walls; keep clean comparison table + single restrained `/plan-your-trip/` CTA.
  - `contextual_trigger` pages (240h merged page, date planner, 12306 HSR page): show custom trip CTA ONLY when a high-complexity trigger fires (cross-province multi-city, RED holiday peak, family with large luggage).
- Affiliate rules:
  - Explicit affiliate disclosure BEFORE the first affiliate link.
  - All affiliate links go through `src/lib/affiliate.ts` with `subid` and `rel="sponsored noopener noreferrer"`.
  - Every comparison table includes at least one non-monetized official/public option.
  - Prefer Viator over GYG when total cost is similar.
  - Do NOT add sitewide nav/footer cross-links to `esimpingce.com` (at most 1-2 contextual body links in eSIM guide).
- Custom Inquiry & Privacy rules (`/plan-your-trip/`):
  - Display explicit referral disclosure above form: "We're not a travel agency. We introduce you to 1-2 vetted local operators and may receive a referral fee from them. You never pay us."
  - Include non-agency legal disclaimer ("referral only, contract is between you and the operator; we never handle client payments").
  - Require explicit GDPR/PIPL cross-border transfer consent checkbox (`consentCrossBorder = true`) before submission.
  - Enforce `src/lib/inquiries.ts` qualification logic (group >= 3, family/group, or estimated total >= $2,500 -> `qualified_agency_lead`).
  - For `diy_self_serve_guide` auto-replies, NEVER inject raw affiliate links into emails unless partner ToS allows it; link to on-site guides instead.

## 4. Definition of Done
Before finishing any phase:
1. Run `npm test` -> 100% pass (44/44 unit tests).
2. Run `npm run build` -> zero TypeScript/Astro build errors.
3. Verify zero SSR HTML pages (only `/api/inquiries.ts` has `prerender = false`).
4. Report changed files, `TODO_VERIFY` commercial price placeholders, and exact Cloudflare Dashboard steps.
