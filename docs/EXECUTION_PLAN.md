# Autonomous Execution Plan v2.5 (16 Pages · 0 SSR · 1 D1 Table)

Execute strictly in phase order. Run `npm test && npm run build` after EVERY phase.

## Phase 0: Shared Layout, SEO Plumbing, Navigation & Core Pages
- [ ] Create `src/layouts/BaseLayout.astro`:
  - Global `Organization` (`@id: "https://explorechinatrip.com/methodology/#org"`) + `BreadcrumbList` JSON-LD.
  - Clean top nav: `Visa` (`/visa/china-visa-free-countries/`), `240h Checker` (`/visa/240-hour-transit-without-visa/`), `Guides` (`/guides/china-payment-apps/`), `Date Planner` (`/tools/china-trip-date-planner/`), `Compare` (`/compare/china-hotels-for-foreigners/`), plus right-side restrained CTA `Plan Your Trip` (`/plan-your-trip/`).
  - Lightweight outbound click tracker for `data-affiliate-subid`.
- [ ] Create `src/components/AffiliateLink.astro`, `VerifiedBadge.astro`, `AffiliateDisclosure.astro`, `CustomTripBanner.astro`.
- [ ] Create `src/pages/llms.txt.ts` (static build-time output, zero maintenance).
- [ ] Create `src/pages/[category]/[slug].astro`:
  - Renders `guides` collection for `visa`, `guides`, `compare`, `itineraries`.
  - Dynamically mounts the matching client-side React island when `embeddedTool !== 'none'` (`TwovChecker`, `PaymentFeeCalculator`, `EsimReadinessChecker`, `TrainVsFlight`).
  - Respects `pageMonetizationMode` strictly (`affiliate_only`, `inquiry_only`, `contextual_trigger`, `none`).
  - Displays optional `contributor` attribution badge for local operator E-E-A-T.
- [ ] Create `src/pages/index.astro` (3-step funnel + policy KPI strip + 4 tool cards + clean DIY/Custom split).
- [ ] Create `src/pages/methodology.astro` (zero affiliate links; author/editorial bio placeholders, 12367 hotline, 48h correction pledge, local operator contributor model, affiliate + referral fee disclosure).

## Phase 1: Verify All 5 Pre-Seeded Engines (44 Unit Tests)
- [ ] Run `npm test` and confirm 44/44 pass:
  - `src/lib/twov/engine.test.ts` (16 — merged URL + `#hash` sharing)
  - `src/lib/tools/date-planner.test.ts` (7)
  - `src/lib/tools/train-vs-flight.test.ts` (7)
  - `src/lib/tools/payment-esim.test.ts` (7)
  - `src/lib/inquiries.test.ts` (7 — total-budget/family fix + GDPR consent + 12-mo retention)

## Phase 2: Client-Side Tool Islands + Standalone Date Planner + Inquiry Backend
- [ ] Build `src/components/TwovChecker.tsx` (reads/writes `window.location.hash` via `parseShareHash` / `buildShareUrl`, 4-tier verdict, UTC+8 clock bar, bilingual "Show Check-in Agent" card, Copy Shareable `#hash` Link, Copy Reddit Markdown, contextual custom trip banner ONLY when `isCrossProvince === true`).
- [ ] Build `src/components/DatePlanner.tsx` + `src/pages/tools/china-trip-date-planner.astro` (100% static; 2027 holiday/makeup workday radar, local timezone drops, `.ics` export, `WebApplication` JSON-LD without fabricated ratings, contextual custom trip banner ONLY on RED peak dates).
- [ ] Build `src/components/PaymentFeeCalculator.tsx` (embeds in `/guides/china-payment-apps/`).
- [ ] Build `src/components/EsimReadinessChecker.tsx` (embeds in `/guides/china-esim-vpn/`).
- [ ] Build `src/components/TrainVsFlight.tsx` (embeds in `/guides/china-high-speed-trains-12306-vs-trip/`, contextual custom trip banner ONLY on `family_luggage` mode).
- [ ] Build `src/pages/plan-your-trip.astro` (static) + `src/components/CustomInquiryForm.tsx` + `src/pages/api/inquiries.ts` (`export const prerender = false`):
  - Form displays explicit referral fee & non-agency disclosure BEFORE inputs.
  - 3 required text fields + optional pills (partyType, serviceScope, budgetTierPerPersonDay, travelerCount, estimatedDays, timeframe) + required GDPR/PIPL cross-border consent checkbox + Cloudflare Turnstile.
  - API verifies Turnstile -> SHA-256 salted IP rate limit (3/day) -> `validateAndClassifyInquiry()` -> inserts into D1 `custom_inquiries` -> pushes full lead + anonymized Chinese dispatch card (`buildAnonymizedGroupDispatchCard()`) to Telegram.

## Phase 3: Write All 12 High-Signal English MDX Pages (Anti-Template, Zero Fabrication)
Write under `src/content/guides/` using `docs/PRD-v2.5.md` facts ONLY (mark any unverified commercial prices as `TODO_VERIFY`; vary structure naturally across pages):
- [ ] `visa/china-visa-free-countries.mdx`
- [ ] `visa/us-citizens-china.mdx`
- [ ] `visa/240-hour-transit-without-visa.mdx` (`embeddedTool: 'twov_checker'`, `pageMonetizationMode: 'contextual_trigger'`)
- [ ] `visa/hainan-visa-free-guangzhou-transit.mdx`
- [ ] `guides/china-payment-apps.mdx` (`embeddedTool: 'payment_fee'`)
- [ ] `guides/china-esim-vpn.mdx` (`embeddedTool: 'esim_readiness'`)
- [ ] `guides/china-high-speed-trains-12306-vs-trip.mdx` (`embeddedTool: 'train_vs_flight'`, `pageMonetizationMode: 'contextual_trigger'`)
- [ ] `guides/essential-china-apps-and-tickets.mdx`
- [ ] `compare/china-hotels-for-foreigners.mdx`
- [ ] `compare/mutianyu-great-wall-tour-cost.mdx`
- [ ] `compare/china-private-guide-driver-cost.mdx` (`pageMonetizationMode: 'inquiry_only'`)
- [ ] `itineraries/first-time-china-10-day-itinerary.mdx` (`pageMonetizationMode: 'inquiry_only'`)
