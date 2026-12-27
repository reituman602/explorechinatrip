import defaultRules from './rules.2026-08-20.json';

export type PassportValidity = 'lt3' | '3to6' | 'gt6';
export type TicketStructure = 'single_pnr' | 'separate_pnr' | 'rail_ferry_exit' | 'unbooked';
export type Verdict =
  | 'SHORT_CIRCUIT_30D'
  | 'ELIGIBLE'
  | 'ELIGIBLE_WITH_WARNINGS'
  | 'INELIGIBLE';

export interface TransitCheckInput {
  passport: string;
  passportValidity: PassportValidity;
  fromRegion: string;
  entryPort: string;
  entryDateTime?: string;       // 'YYYY-MM-DDTHH:mm' in CST (UTC+8)
  stayTargets: string[];        // Province code ('BJ'), prefecture ID ('SC_CHENGDU'), or trap alias ('TRAP_JIUZHAIGOU')
  exitPort: string;
  exitDateTime?: string;        // 'YYYY-MM-DDTHH:mm' in CST (UTC+8)
  toRegion: string;
  ticketStructure: TicketStructure;
  airlineIata?: string;
  hasChinaTechStop?: boolean;
  forceTwovCheck?: boolean;
}

export interface RuleHit {
  code: string;
  severity: 'hard_fail' | 'warning' | 'info';
  title: string;
  detail: string;
  fixHint?: string;
  sourceUrl?: string;
}

export interface ClockBreakdown {
  entryCST: string;
  clockStartsCST: string;
  deadlineCST: string;
  totalElapsedHours: number;
  hoursUsedAfterClockStart: number;
  bufferHours: number;
  isWithin240h: boolean;
}

export interface TransitCheckResult {
  verdict: Verdict;
  policyVersion: string;
  verifiedDate: string;
  shortCircuitReason?: 'unilateral_30d' | 'mutual_visa_free';
  clock: ClockBreakdown | null;
  hardFails: RuleHit[];
  warnings: RuleHit[];
  infos: RuleHit[];
  commercialHooks: {
    primaryCity: string;
    isCrossProvince: boolean;
    offers: Array<'airport_transfer' | 'hotel' | 'hsr' | 'esim'>;
  };
}

export type TwovRulesData = typeof defaultRules;

/**
 * v2.5 Architecture: Checker is embedded directly inside the authoritative 240h rules page.
 * Shareable state lives in URL #hash fragments so the page remains 100% static (zero SSR)
 * and search engines never crawl parameterized duplicate URLs.
 */
export const CANONICAL_CHECKER_URL =
  'https://explorechinatrip.com/visa/240-hour-transit-without-visa/';

const NIA_MAIN_URL = 'https://www.nia.gov.cn/n741440/n741577/c1731205/content.html';
const CST_OFFSET_MS = 8 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

function parseCSTDateTime(isoLocal: string): { ms: number; y: number; m: number; d: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(isoLocal.trim());
  if (!match) return null;
  const [, ys, ms, ds, hs, mins] = match;
  const y = Number(ys), m = Number(ms), d = Number(ds), h = Number(hs), min = Number(mins);
  const utcMs = Date.UTC(y, m - 1, d, h, min, 0) - CST_OFFSET_MS;
  if (Number.isNaN(utcMs)) return null;
  return { ms: utcMs, y, m, d };
}

function formatCST(utcMs: number): string {
  const d = new Date(utcMs + CST_OFFSET_MS);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} CST`;
}

export function calculate240hClock(entryLocal?: string, exitLocal?: string): ClockBreakdown | null {
  if (!entryLocal || !exitLocal) return null;
  const entry = parseCSTDateTime(entryLocal);
  const exit = parseCSTDateTime(exitLocal);
  if (!entry || !exit) return null;

  const clockStartMs = Date.UTC(entry.y, entry.m - 1, entry.d + 1, 0, 0, 0) - CST_OFFSET_MS;
  const deadlineMs = clockStartMs + 240 * HOUR_MS;

  const totalElapsedHours = Math.round(((exit.ms - entry.ms) / HOUR_MS) * 10) / 10;
  const hoursUsedAfterClockStart = Math.max(0, Math.round(((exit.ms - clockStartMs) / HOUR_MS) * 10) / 10);
  const bufferHours = Math.round(((deadlineMs - exit.ms) / HOUR_MS) * 10) / 10;

  return {
    entryCST: formatCST(entry.ms),
    clockStartsCST: formatCST(clockStartMs),
    deadlineCST: formatCST(deadlineMs),
    totalElapsedHours,
    hoursUsedAfterClockStart,
    bufferHours,
    isWithin240h: exit.ms <= deadlineMs && exit.ms >= entry.ms,
  };
}

export function evaluate240hTransit(
  input: TransitCheckInput,
  rules: TwovRulesData = defaultRules
): TransitCheckResult {
  const hardFails: RuleHit[] = [];
  const warnings: RuleHit[] = [];
  const infos: RuleHit[] = [];

  const passport = input.passport.toUpperCase();
  const fromRegion = input.fromRegion.toUpperCase();
  const toRegion = input.toRegion.toUpperCase();
  const entryPortCode = input.entryPort.toUpperCase();
  const exitPortCode = input.exitPort.toUpperCase();

  const portMap = new Map(rules.ports.map((p) => [p.code, p]));
  const provinceMap = new Map(rules.provinces.map((p) => [p.code, p]));
  const entryPort = portMap.get(entryPortCode);
  const exitPort = portMap.get(exitPortCode);

  const primaryCity = entryPort?.primaryCity ?? 'Beijing';
  const visitedProvinceCodes = new Set<string>();
  if (entryPort) visitedProvinceCodes.add(entryPort.provinceCode);
  if (exitPort) visitedProvinceCodes.add(exitPort.provinceCode);

  // STEP 1: Nationality short-circuit + 57-country list + passport validity
  const isUnilateral30d = rules.countries.unilateral30d.codes.includes(passport);
  const isMutual = rules.countries.mutualVisaFree.includes(passport);

  if (!input.forceTwovCheck && (isUnilateral30d || isMutual)) {
    const reason = isUnilateral30d ? 'unilateral_30d' : 'mutual_visa_free';
    const isBrunei = rules.countries.unilateral30d.noEndDateCodes.includes(passport);
    infos.push({
      code: 'BETTER_PATH_30D_VISA_FREE',
      severity: 'info',
      title: isUnilateral30d
        ? 'You likely do NOT need 240h Transit — you qualify for 30-day Visa-Free Entry'
        : 'You qualify for Mutual Visa-Free Entry',
      detail: isUnilateral30d
        ? `Ordinary ${passport} passports get up to 30 days visa-free (${isBrunei ? 'no announced end date' : `valid through ${rules.countries.unilateral30d.validUntil}`}) with round-trip flights allowed and no 24-province restriction.`
        : `Ordinary ${passport} passports are covered by a bilateral mutual visa-exemption treaty (verify per-entry and cumulative stay caps).`,
      fixHint: 'Skip 240h transit paperwork unless you specifically want to verify transit eligibility.',
    });

    return {
      verdict: 'SHORT_CIRCUIT_30D',
      policyVersion: rules.meta.policyVersion,
      verifiedDate: rules.meta.verifiedDate,
      shortCircuitReason: reason,
      clock: calculate240hClock(input.entryDateTime, input.exitDateTime),
      hardFails: [],
      warnings: [],
      infos,
      commercialHooks: {
        primaryCity,
        isCrossProvince: true,
        offers: ['airport_transfer', 'hotel', 'hsr', 'esim'],
      },
    };
  }

  if (!rules.countries.twov57.includes(passport)) {
    hardFails.push({
      code: 'NATIONALITY_NOT_ELIGIBLE',
      severity: 'hard_fail',
      title: `Passport (${passport}) is not on the 57-country 240h TWOV list`,
      detail: 'Only ordinary passport holders from the 57 NIA-listed countries qualify for 240-hour visa-free transit.',
      fixHint: 'Check 24-hour direct air transit, Hainan 30-day visa-free (81 countries), or apply for a Chinese visa.',
      sourceUrl: NIA_MAIN_URL,
    });
  }

  if (input.passportValidity === 'lt3') {
    hardFails.push({
      code: 'PASSPORT_VALIDITY_LT_3M',
      severity: 'hard_fail',
      title: 'Passport validity is under 3 months',
      detail: 'NIA requires your passport to remain valid for at least 3 months from entry.',
      fixHint: 'Renew your passport before travel.',
      sourceUrl: NIA_MAIN_URL,
    });
  } else if (input.passportValidity === '3to6') {
    warnings.push({
      code: 'PASSPORT_VALIDITY_3_TO_6M',
      severity: 'warning',
      title: 'Passport has 3-6 months remaining (Check-in Friction Risk)',
      detail: 'Chinese immigration requires 3 months, but some airline agents enforce 6 months at departure.',
      fixHint: 'Confirm in writing with your operating airline before flying.',
    });
  }

  // STEP 2: Strict adjacent third-country/region check (A -> CN -> B, A != B)
  if (fromRegion === 'CN' || toRegion === 'CN') {
    hardFails.push({
      code: 'INVALID_NON_INTERNATIONAL_LEG',
      severity: 'hard_fail',
      title: 'Both adjacent legs must be outside Mainland China',
      detail: '240h transit requires entering from abroad (or HK/MO/TW) and exiting to a different country or region.',
      sourceUrl: NIA_MAIN_URL,
    });
  } else if (fromRegion === toRegion) {
    hardFails.push({
      code: 'SAME_ORIGIN_AND_DESTINATION',
      severity: 'hard_fail',
      title: `Round-trip detected on adjacent legs (${fromRegion} -> China -> ${toRegion})`,
      detail: 'Border control ONLY checks the immediate stop before China and the immediate stop after China. Same layover country on both sides violates TWOV.',
      fixHint: 'Route one side through a different country or region (HK, MO, TW, Seoul, Tokyo, or Singapore).',
      sourceUrl: NIA_MAIN_URL,
    });
  }

  if (
    rules.countries.specialRegions.includes(fromRegion as 'HK' | 'MO' | 'TW') ||
    rules.countries.specialRegions.includes(toRegion as 'HK' | 'MO' | 'TW')
  ) {
    infos.push({
      code: 'SPECIAL_REGION_VALID',
      severity: 'info',
      title: 'Hong Kong, Macao & Taiwan count as valid separate regions',
      detail: `Your adjacent legs (${fromRegion} -> Mainland China -> ${toRegion}) satisfy the third-region rule if both sides differ.`,
    });
  }

  // STEP 3: 65-port whitelist (incl. Guangdong any-open-port exit rule)
  if (!entryPort) {
    hardFails.push({
      code: 'ENTRY_PORT_NOT_ELIGIBLE',
      severity: 'hard_fail',
      title: `Entry port (${entryPortCode}) is NOT on the 65-port 240h list`,
      detail: 'Luohu, Futian, Shenzhen Bay, and airports in excluded provinces cannot issue 240h temporary entry permits.',
      fixHint: 'Enter via an approved port such as PVG, PEK, CAN, SZX, HK West Kowloon HSR (WKX), or Shekou Port.',
      sourceUrl: NIA_MAIN_URL,
    });
  } else if (entryPort.mode !== 'air') {
    warnings.push({
      code: 'NON_AIR_ENTRY_PORT_BUFFER',
      severity: 'warning',
      title: `Non-airport entry port (${entryPort.name})`,
      detail: 'Rail, land, and ferry ports require extra processing time and printed onward tickets.',
      fixHint: 'Arrive early with printed onward ticket and hotel confirmations.',
    });
  }

  const isGuangdongSpecialExit =
    exitPortCode === 'GD_OTHER_OPEN' || exitPort?.provinceCode === 'GD';

  if (!exitPort && !isGuangdongSpecialExit) {
    warnings.push({
      code: 'EXIT_PORT_UNLISTED_VERIFY',
      severity: 'warning',
      title: `Exit port (${exitPortCode}) is not in the core 65-port table`,
      detail: 'Exit ports must be open international ports inside the 24 regions (Guangdong permits exiting via any open port in the province).',
      fixHint: 'Prefer one of the 65 designated ports to avoid airline check-in pushback.',
    });
  }

  // STEP 4: Strict prefecture whitelist for 6 partial provinces + attraction trap aliases
  const permittedCityByProvince = new Map<string, Set<string>>();
  const trapAliasMap = new Map<
    string,
    { provinceCode: string; provinceName: string; name: string; prefecture: string; nearestAllowed: string }
  >();

  for (const prov of rules.provinces) {
    if (prov.scope === 'partial' && prov.permittedCities) {
      permittedCityByProvince.set(prov.code, new Set(prov.permittedCities.map((c) => c.id)));
    }
    if (prov.restrictedTraps) {
      for (const t of prov.restrictedTraps) {
        trapAliasMap.set(t.id, {
          provinceCode: prov.code,
          provinceName: prov.name,
          name: t.name,
          prefecture: t.prefecture,
          nearestAllowed: t.nearestAllowed,
        });
      }
    }
  }

  const excludedProvMap = new Map(rules.excludedProvinces.map((p) => [p.code, p.name]));
  const excludedSpotMap = new Map<string, { provinceName: string; spotName: string }>();
  for (const ex of rules.excludedProvinces) {
    for (const s of ex.popularSpots) {
      excludedSpotMap.set(s.id, { provinceName: ex.name, spotName: s.name });
    }
  }

  for (const rawTarget of input.stayTargets) {
    const target = rawTarget.toUpperCase().trim();
    if (!target) continue;

    if (trapAliasMap.has(target)) {
      const trap = trapAliasMap.get(target)!;
      hardFails.push({
        code: `PREFECTURE_NOT_PERMITTED_${target}`,
        severity: 'hard_fail',
        title: `${trap.name} (${trap.prefecture}, ${trap.provinceName}) is OUTSIDE the permitted city whitelist`,
        detail: `Common traveler trap: ${trap.provinceName} is only open to designated prefectures. ${trap.name} falls under ${trap.prefecture}, which is not on the NIA whitelist.`,
        fixHint: `Stay within permitted cities such as ${trap.nearestAllowed}, or apply for a standard Chinese visa.`,
        sourceUrl: NIA_MAIN_URL,
      });
      continue;
    }

    if (excludedSpotMap.has(target)) {
      const ex = excludedSpotMap.get(target)!;
      hardFails.push({
        code: `EXCLUDED_PROVINCE_${target}`,
        severity: 'hard_fail',
        title: `${ex.spotName} (${ex.provinceName}) is NOT covered by 240h TWOV`,
        detail: `${ex.provinceName} is completely excluded from the 24 permitted regions.`,
        fixHint: 'Remove this stop or obtain a regular Chinese visa.',
        sourceUrl: NIA_MAIN_URL,
      });
      continue;
    }

    if (excludedProvMap.has(target)) {
      hardFails.push({
        code: `EXCLUDED_PROVINCE_${target}`,
        severity: 'hard_fail',
        title: `${excludedProvMap.get(target)} is NOT one of the 24 permitted regions`,
        detail: 'Entering an excluded province violates your 240h temporary entry permit.',
        sourceUrl: NIA_MAIN_URL,
      });
      continue;
    }

    if (provinceMap.has(target)) {
      const prov = provinceMap.get(target)!;
      visitedProvinceCodes.add(prov.code);
      if (prov.scope === 'partial') {
        warnings.push({
          code: `PARTIAL_PROVINCE_SELECT_CITY_${prov.code}`,
          severity: 'warning',
          title: `${prov.name} is only partially open — select specific cities`,
          detail: `Only designated prefecture-level cities in ${prov.name} are allowed under 240h TWOV.`,
          fixHint: `Choose exact cities in ${prov.name} to confirm your itinerary stays inside the whitelist.`,
        });
      }
      continue;
    }

    const prefixMatch = /^([A-Z]{2})_(.+)$/.exec(target);
    if (prefixMatch) {
      const [, provCode, citySlug] = prefixMatch;
      if (excludedProvMap.has(provCode)) {
        hardFails.push({
          code: `EXCLUDED_PROVINCE_${target}`,
          severity: 'hard_fail',
          title: `${citySlug} (${excludedProvMap.get(provCode)}) is in an excluded province`,
          detail: `${excludedProvMap.get(provCode)} is completely outside the 240h program.`,
          sourceUrl: NIA_MAIN_URL,
        });
        continue;
      }

      const prov = provinceMap.get(provCode);
      if (!prov) {
        warnings.push({
          code: `UNKNOWN_STAY_AREA_${target}`,
          severity: 'warning',
          title: `Unrecognized destination code (${target})`,
          detail: 'Verify this city against the official 24-region prefecture whitelist.',
        });
        continue;
      }

      visitedProvinceCodes.add(prov.code);
      if (prov.scope === 'partial') {
        const whitelist = permittedCityByProvince.get(prov.code)!;
        if (!whitelist.has(target)) {
          hardFails.push({
            code: `PREFECTURE_NOT_IN_WHITELIST_${target}`,
            severity: 'hard_fail',
            title: `${citySlug} (${prov.name}) is NOT on the 240h prefecture whitelist`,
            detail: `${prov.name} restricts 240h visitors to ${whitelist.size} designated prefecture-level cities only.`,
            fixHint: `Keep travel inside approved ${prov.name} cities or obtain a regular visa.`,
            sourceUrl: NIA_MAIN_URL,
          });
        }
      }
    }
  }

  // STEP 5: UTC+8 exact clock check
  const clock = calculate240hClock(input.entryDateTime, input.exitDateTime);
  if (clock) {
    if (clock.totalElapsedHours < 0) {
      hardFails.push({
        code: 'INVALID_TIME_ORDER',
        severity: 'hard_fail',
        title: 'Exit date/time is earlier than entry date/time',
        detail: 'Check your China Standard Time (UTC+8) arrival and departure times.',
      });
    } else if (!clock.isWithin240h) {
      hardFails.push({
        code: 'EXCEEDS_240H_LIMIT',
        severity: 'hard_fail',
        title: `Itinerary exceeds 240-hour deadline by ${Math.abs(clock.bufferHours)} hours`,
        detail: `Clock starts ${clock.clockStartsCST} and expires strictly at ${clock.deadlineCST}. Rebooking after entry does not extend this deadline.`,
        fixHint: `Book your exit earlier than ${clock.deadlineCST}, or apply for a tourist visa.`,
        sourceUrl: NIA_MAIN_URL,
      });
    } else if (clock.bufferHours < 6) {
      warnings.push({
        code: 'TIGHT_DEADLINE_BUFFER',
        severity: 'warning',
        title: `Tight exit buffer (${clock.bufferHours} hours before 240h cutoff)`,
        detail: `The deadline (${clock.deadlineCST}) applies when you clear exit immigration, not when you reach the airport.`,
        fixHint: 'Leave at least 6-12 hours of buffer before midnight on your final day.',
      });
    }
  }

  // STEP 6: Ticket structure
  if (input.ticketStructure === 'unbooked') {
    hardFails.push({
      code: 'NO_CONFIRMED_ONWARD_TICKET',
      severity: 'hard_fail',
      title: 'Confirmed onward ticket is mandatory before boarding',
      detail: 'Airlines and border control require a paid, confirmed onward ticket with fixed date and seat. Open or standby tickets are rejected.',
      fixHint: 'Book a confirmed onward flight, ferry, or cross-border train before departing for China.',
      sourceUrl: NIA_MAIN_URL,
    });
  } else if (input.ticketStructure === 'separate_pnr') {
    warnings.push({
      code: 'SEPARATE_PNR_CHECKIN_RISK',
      severity: 'warning',
      title: 'Separate tickets (two PNRs) increase check-in scrutiny',
      detail: 'Separate bookings are legally valid, but check-in staff cannot see your onward reservation automatically.',
      fixHint: 'Print your onward e-ticket showing the 13-digit ticket number, confirmed seat/date, and passport name.',
    });
  } else if (input.ticketStructure === 'rail_ferry_exit') {
    warnings.push({
      code: 'NON_AIR_ONWARD_PROOF',
      severity: 'warning',
      title: 'Rail / Ferry exit requires confirmed dated seat ticket',
      detail: 'Confirmed cross-border HSR or ferry tickets are valid; walking across a land border without a dated ticket is not accepted.',
      fixHint: 'Carry printed ticket proof and confirm your inbound airline accepts non-air onward tickets.',
    });
  }

  // STEP 7: Domestic technical stopover
  if (input.hasChinaTechStop) {
    warnings.push({
      code: 'CHINA_DOMESTIC_STOPOVER',
      severity: 'warning',
      title: 'Flight includes an additional Mainland China stopover',
      detail: 'You generally clear immigration at your first Mainland touchdown airport, which must be one of the 65 eligible ports.',
      fixHint: 'Re-run this check using your first Mainland touchdown airport as the entry port.',
    });
  }

  // STEP 8: Final verdict & commercial hooks
  let verdict: Verdict = 'ELIGIBLE';
  if (hardFails.length > 0) verdict = 'INELIGIBLE';
  else if (warnings.length > 0) verdict = 'ELIGIBLE_WITH_WARNINGS';

  const isCrossProvince = visitedProvinceCodes.size > 1;
  const offers: Array<'airport_transfer' | 'hotel' | 'hsr' | 'esim'> =
    verdict === 'INELIGIBLE'
      ? []
      : isCrossProvince
        ? ['airport_transfer', 'hotel', 'hsr', 'esim']
        : ['airport_transfer', 'hotel', 'esim'];

  return {
    verdict,
    policyVersion: rules.meta.policyVersion,
    verifiedDate: rules.meta.verifiedDate,
    clock,
    hardFails,
    warnings,
    infos,
    commercialHooks: { primaryCity, isCrossProvince, offers },
  };
}

const TICKET_SHORT: Record<TicketStructure, string> = {
  single_pnr: 'single',
  separate_pnr: 'sep',
  rail_ferry_exit: 'rail',
  unbooked: 'none',
};

const REVERSE_TICKET: Record<string, TicketStructure> = {
  single: 'single_pnr',
  sep: 'separate_pnr',
  rail: 'rail_ferry_exit',
  none: 'unbooked',
};

/**
 * Encodes checker state in URL #hash fragment (NOT query string) to keep the page 100% static
 * and prevent search engines from crawling parameterized duplicate URLs.
 */
export function buildShareUrl(input: TransitCheckInput, baseUrl = CANONICAL_CHECKER_URL): string {
  const params = new URLSearchParams();
  params.set('v', '1');
  params.set('p', input.passport.toUpperCase());
  params.set('from', input.fromRegion.toUpperCase());
  params.set('in', input.entryPort.toUpperCase());
  params.set('out', input.exitPort.toUpperCase());
  params.set('to', input.toRegion.toUpperCase());
  if (input.entryDateTime) params.set('arr', input.entryDateTime);
  if (input.exitDateTime) params.set('dep', input.exitDateTime);
  if (input.stayTargets.length > 0) params.set('c', input.stayTargets.slice(0, 10).join(','));
  params.set('t', TICKET_SHORT[input.ticketStructure]);
  if (input.passportValidity !== 'gt6') params.set('pv', input.passportValidity);
  if (input.airlineIata) params.set('al', input.airlineIata.toUpperCase());
  if (input.hasChinaTechStop) params.set('stop', '1');
  if (input.forceTwovCheck) params.set('force', '1');
  const cleanBase = baseUrl.replace(/[#?].*$/, '');
  return `${cleanBase}#${params.toString()}`;
}

export function parseShareHash(hashString: string): Partial<TransitCheckInput> {
  const cleaned = hashString.replace(/^#/, '').trim();
  if (!cleaned) return {};
  const params = new URLSearchParams(cleaned);
  const p = params.get('p');
  if (!p) return {};
  const pv = params.get('pv');
  const t = params.get('t') ?? 'single';
  const c = params.get('c');

  return {
    passport: p.toUpperCase().slice(0, 2),
    fromRegion: (params.get('from') ?? 'US').toUpperCase().slice(0, 2),
    entryPort: (params.get('in') ?? 'PVG').toUpperCase(),
    exitPort: (params.get('out') ?? 'PEK').toUpperCase(),
    toRegion: (params.get('to') ?? 'JP').toUpperCase().slice(0, 2),
    entryDateTime: params.get('arr') ?? undefined,
    exitDateTime: params.get('dep') ?? undefined,
    stayTargets: c ? c.split(',').filter(Boolean).slice(0, 10) : [],
    ticketStructure: REVERSE_TICKET[t] ?? 'single_pnr',
    passportValidity: pv === 'lt3' || pv === '3to6' ? pv : 'gt6',
    airlineIata: params.get('al')?.toUpperCase().slice(0, 3),
    hasChinaTechStop: params.get('stop') === '1',
    forceTwovCheck: params.get('force') === '1',
  };
}

export function buildRedditMarkdown(
  input: TransitCheckInput,
  result: TransitCheckResult,
  shareUrl: string
): string {
  const badge =
    result.verdict === 'ELIGIBLE'
      ? 'ELIGIBLE'
      : result.verdict === 'ELIGIBLE_WITH_WARNINGS'
        ? 'ELIGIBLE (With Check-in/Border Warnings)'
        : result.verdict === 'SHORT_CIRCUIT_30D'
          ? '30-DAY VISA-FREE AVAILABLE (No 240h Transit Needed)'
          : 'NOT ELIGIBLE';

  const lines = [
    `**China 240h Transit Check:** ${badge}`,
    `- **Route:** ${input.fromRegion} -> ${input.entryPort} (Entry) -> ${input.exitPort} (Exit) -> ${input.toRegion} | Passport: ${input.passport}`,
  ];
  if (result.clock) {
    lines.push(
      `- **240h Clock:** Starts ${result.clock.clockStartsCST} | Deadline ${result.clock.deadlineCST} (${result.clock.bufferHours}h buffer)`
    );
  }
  if (result.hardFails.length > 0) {
    lines.push(`- **Blockers:** ${result.hardFails.map((f) => f.title).join('; ')}`);
  }
  if (result.warnings.length > 0) {
    lines.push(`- **Watch-outs:** ${result.warnings.map((w) => w.title).join('; ')}`);
  }
  lines.push(`- *Checked against NIA rules (${result.verifiedDate}) — [Verify this exact route](${shareUrl})*`);
  return lines.join('\n');
}
