# Autonomous Execution Plan v2.5 (16 Pages · 0 SSR · 1 D1 Table)

See the [v2.8 release checklist](#v28-release-checklist) and [proposed v2.9 priorities](#v29-content-review). The v2.5 tasks below describe the original implementation.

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

## v2.8 release checklist

Local implementation reviewed 28 December 2026. See [launch steps and outstanding evidence](LAUNCH-v2.8.md). Unchecked items are proposals or outstanding work. Keep the four content directories, static HTML and the single inquiry API. Run `npm test && npm run build` after each implementation phase, plus the relevant verification scripts.

### First release · Hainan and closed inquiries

- [ ] Target production by 15 January 2027, before or alongside the homepage changes. Check the existing Hainan page against [NIA Announcement No. 9](https://www.nia.gov.cn/n794014/n1050181/n1050489/c1832135/content.html). The expanded list took effect on 18 December 2026. Guangzhou Baiyun transfers start on 1 February 2027. Verify public HTTP 200, canonical URL, sitemap and date-specific wording again on 1 February.
- [x] Split launch checks by enabled feature. Require real editorial identity for public release. Disable unconfigured affiliate placements and verify ordinary official links still work. Keep full checks for any enabled integration. Verify that the Pages deployment configuration omits unbound D1 resources when inquiries are disabled.
- [x] Default inquiries to closed. Require an explicit operator decision and valid configuration to enable them. While closed, hide the form and referral promises, return 503 on direct POST without writing or notifying, and keep a short static `noindex, follow` page with DIY links. Use the correct share image independently of the robots directive. Exclude the page from sitemap and llms.txt.
- [x] Check header, homepage, itinerary and comparison banners, and contextual tool prompts in both states. Route closed-state navigation to useful planning content. Test production HTML and hydrated interactions. Update build, Pages and API tests for both modes.

### Content · 25 to 29 pages plus 404

- [ ] Keep Shanghai first, then Chongqing, Mutianyu, Yuanjiajie pillars and Chengdu. Verify real locations, public-domain licenses, credits and responsive crops. Keep the Li River on the 14-day itinerary. Only show destination tiles with useful live targets.
- [x] Build the nine-day itinerary and test both train presets, the transit draft and the eight-night budget.
- [ ] Publish the nine-day, eight-night Chengdu–Chongqing–Zhangjiajie itinerary first. Use three nights in Chengdu, two in Chongqing and three in Zhangjiajie. Link both train comparisons and verify actual travel dates, stations and onward connections. Keep the itinerary inquiry-only with independent booking options.
- [x] Show a worked example in China local time. Entry on 1 March at 14:00 starts the [240-hour clock](https://www.nia.gov.cn/n794014/n1050181/n1050489/c1751080/content.html) at 00:00 on 2 March. Departure on 9 March at 18:00 uses 186 hours and leaves 54. The calculated limit is 00:00 on 12 March. Advise leaving earlier, checking the issued permit and rerunning the checker before adding days. Include before/after boundary tests.
- [ ] Check passport eligibility, confirmed onward travel to a different country or region, actual international flights and all travel segments against the [NIA port and stay-area list](https://www.nia.gov.cn/n741440/n741577/c1731205/content.html). Present Changsha as an alternative exit. For Mount Emei, document the [Leshan administrative area](https://www.leshan.gov.cn/preview/resources/Articles/66510115/2024/12/27/20250709153421-375871.pdf#page=8) and check any detours. Keep the checker link hash-only. Never auto-forward traveler inputs to operators.
- [x] Add Chongqing, Zhangjiajie and Chengdu trip planners under `/guides/` in that order. Include dated sources, actual planning decisions and official booking options. Keep affiliate links off inquiry-only pages. Mark unverified commercial rates `TODO_VERIFY` internally.

### Parallel work · before accepting inquiries

- [ ] Start partner vetting now. Verify inbound business credentials, insurance, English response commitments, operating areas, complaint handling, attribution, data handling and signed fee terms. Publish only substantiated promises. Confirm the operator review workflow before enabling submissions.
- [x] Replace both current Telegram messages with one allowlisted notification containing only reference ID, budget tier, party size and approved city names. Exclude free text, contact details, passport data, IP hashes and full checker results. Check payloads with synthetic data. Use restricted D1 access for authorized review until a separate back office exists. Distinguish internal notification from partner dispatch.
- [ ] Update consent, privacy, methodology and tests together. Document access, withdrawal and deletion across existing copies. Confirm the proposed 90-day retention separately before changing the current 365-day expiry or historical records. Separate financial attribution from contact data.
- [x] Implement the daily D1 sweep and verify expiry, retry and sanitized failure handling against an in-memory copy of the migration.
- [ ] Deploy a dedicated [scheduled Worker](https://developers.cloudflare.com/workers/configuration/cron-triggers/) with the same D1 binding, no public HTTP endpoint and a daily UTC schedule. Keep cleanup keyed to `expires_at` and the UTC rate-limit window. Test with no submissions, expired and live rows, repeat runs, failure alerts and count-only logs. Verify the production trigger independently of Pages.
- [ ] After opening, compare confirmed net revenue per 1,000 relevant visits, response times and conversions at 90 days. Treat posted commission rates as estimates until verified against the approved agreement.

## v2.9 content review

Local implementation reviewed 28 December 2026. See [release checks and remaining evidence](LAUNCH-v2.9.md). Judge each page by the decision a traveler can make, the evidence for it and the fallback when plans change.

### Release v2.8 this week

- [ ] Follow [the content launch steps](LAUNCH-v2.8.md). Verify the real editor name, English bio and optional HTTPS profile (omit sameAs when blank) in the production build. Keep inquiries closed. Run release checks and test the production domain before notifying search engines.
- [x] Review the two cost pages separately. Keep the sourced Mutianyu subtotals discoverable. Frame the private guide worksheet as a way to compare quotes until comparable rates are available. For any page intentionally excluded from search, set crawlable noindex, omit it from the sitemap and submission list, and adjust build checks together. Sitemap omission alone still allows discovery.
- [ ] Verify the Search Console property and submit [the sitemap index](https://explorechinatrip.com/sitemap-index.xml). Confirm the live IndexNow key and submit canonical URLs once. The local preview includes 29 entries for 30 pages plus a separate 404.

### First updates

- [x] Cross-check the [NIA No. 9 annex](https://www.nia.gov.cn/n741440/n741542/c1832135/content.html) against all 81 codes in `src/lib/twov/hainan.json`. The US is listed under the Americas. The expanded list took effect on 18 December 2026. The Baiyun provision starts on 1 February 2027.
- [x] Compare through tickets and separate bookings, baggage, missed flights and entry proof on the Hainan page using the carrier’s guidance.
- [ ] Recheck the Baiyun arrangements on 1 February 2027. Confirm unresolved entry questions with 12367.
- [ ] On 2 January 2027, check [Tencent's first-link offer](https://www.tencent.com/en-us/articles/2202338.html) and current in-app terms. Distinguish enrollment dates from the individual benefit period. Keep promotions out of the fee model and avoid promising an extension or blanket expiry. Update the review metadata after checking.

### Costs and city planning

- [x] Publish 1, 2 and 4 adult subtotals, coach schedules and sourced ride combinations. Retain internal checks for feeder connections and date-specific private quotes.
- [x] Publish 18 Viator starting prices across six cities, including pricing units, duration, pickup, service differences and cancellation terms. All comparison links are plain citations.
- [ ] Collect matched checkout totals for fixed travel dates and group sizes before calculating ranges. Add signed local quotes separately when available.
- [x] Embed the quote comparison on the same static page. Calculate group and per-person totals locally, separate fixed and per-person items, and flag missing costs. No storage or transmission of quote inputs.
- [x] Improve the existing three planners with sourced decisions on station and hotel access in Chongqing, entrances and ticket validity in Zhangjiajie, and panda visits and day-trip tradeoffs in Chengdu. Add only `/guides/shanghai-trip-planner/` for 30 pages plus 404. Revisit Beijing and Xi'an after Search Console data arrives.
