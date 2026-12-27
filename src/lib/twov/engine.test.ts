import { describe, expect, it } from 'vitest';
import {
  buildRedditMarkdown,
  buildShareUrl,
  calculate240hClock,
  evaluate240hTransit,
  parseShareHash,
  type TransitCheckInput,
} from './engine';

const baseValidUS: TransitCheckInput = {
  passport: 'US',
  passportValidity: 'gt6',
  fromRegion: 'US',
  entryPort: 'PVG',
  entryDateTime: '2027-03-10T14:30',
  stayTargets: ['SH', 'BJ'],
  exitPort: 'PEK',
  exitDateTime: '2027-03-19T18:00',
  toRegion: 'JP',
  ticketStructure: 'single_pnr',
};

describe('240h TWOV Rule Engine (v2.5 Static Hash Mode)', () => {
  it('1. passes clean US cross-province transit and activates HSR commercial hook', () => {
    const res = evaluate240hTransit(baseValidUS);
    expect(res.verdict).toBe('ELIGIBLE');
    expect(res.hardFails).toHaveLength(0);
    expect(res.commercialHooks.isCrossProvince).toBe(true);
    expect(res.commercialHooks.offers).toContain('hsr');
  });

  it('2. short-circuits UK and Canada passports to 30-day unilateral visa-free', () => {
    const uk = evaluate240hTransit({ ...baseValidUS, passport: 'GB' });
    const ca = evaluate240hTransit({ ...baseValidUS, passport: 'CA' });
    expect(uk.verdict).toBe('SHORT_CIRCUIT_30D');
    expect(ca.verdict).toBe('SHORT_CIRCUIT_30D');
  });

  it('3. allows forcing 240h evaluation for 30-day eligible passports', () => {
    const res = evaluate240hTransit({ ...baseValidUS, passport: 'GB', forceTwovCheck: true });
    expect(res.verdict).toBe('ELIGIBLE');
  });

  it('4. blocks non-57-country nationality (e.g. India)', () => {
    const res = evaluate240hTransit({ ...baseValidUS, passport: 'IN' });
    expect(res.verdict).toBe('INELIGIBLE');
    expect(res.hardFails.some((f) => f.code === 'NATIONALITY_NOT_ELIGIBLE')).toBe(true);
  });

  it('5. blocks hidden round-trip via same layover country (JP -> CN -> JP)', () => {
    const res = evaluate240hTransit({ ...baseValidUS, fromRegion: 'JP', toRegion: 'JP' });
    expect(res.verdict).toBe('INELIGIBLE');
    expect(res.hardFails.some((f) => f.code === 'SAME_ORIGIN_AND_DESTINATION')).toBe(true);
  });

  it('6. allows Hong Kong to Macao special-region routing with rail/ferry warning', () => {
    const res = evaluate240hTransit({
      ...baseValidUS,
      fromRegion: 'HK',
      entryPort: 'WKX',
      stayTargets: ['GD'],
      exitPort: 'SKUPORT',
      toRegion: 'MO',
      ticketStructure: 'rail_ferry_exit',
    });
    expect(res.verdict).toBe('ELIGIBLE_WITH_WARNINGS');
    expect(res.infos.some((i) => i.code === 'SPECIAL_REGION_VALID')).toBe(true);
  });

  it('7. allows Guangdong any-open-port exit special rule', () => {
    const res = evaluate240hTransit({
      ...baseValidUS,
      entryPort: 'CAN',
      stayTargets: ['GD'],
      exitPort: 'GD_OTHER_OPEN',
      toRegion: 'HK',
    });
    expect(res.verdict).toBe('ELIGIBLE');
  });

  it('8. blocks ineligible entry ports such as Urumqi', () => {
    const res = evaluate240hTransit({ ...baseValidUS, entryPort: 'URC' });
    expect(res.verdict).toBe('INELIGIBLE');
    expect(res.hardFails.some((f) => f.code === 'ENTRY_PORT_NOT_ELIGIBLE')).toBe(true);
  });

  it('9. passes whitelisted prefectures in partial provinces (Chengdu, Lijiang, Datong)', () => {
    const res = evaluate240hTransit({
      ...baseValidUS,
      stayTargets: ['SC_CHENGDU', 'YN_LIJIANG', 'SX_DATONG'],
    });
    expect(res.verdict).toBe('ELIGIBLE');
  });

  it('10. strictly blocks non-whitelisted prefecture even if not a famous trap (e.g. Panzhihua)', () => {
    const res = evaluate240hTransit({ ...baseValidUS, stayTargets: ['SC_PANZHIHUA'] });
    expect(res.verdict).toBe('INELIGIBLE');
    expect(res.hardFails.some((f) => f.code === 'PREFECTURE_NOT_IN_WHITELIST_SC_PANZHIHUA')).toBe(true);
  });

  it('11. maps famous attraction traps (Jiuzhaigou, Pingyao, Shangri-La) to prefecture hard fails', () => {
    const res = evaluate240hTransit({
      ...baseValidUS,
      stayTargets: ['TRAP_JIUZHAIGOU', 'TRAP_PINGYAO', 'TRAP_SHANGRILA'],
    });
    expect(res.verdict).toBe('INELIGIBLE');
    expect(res.hardFails).toHaveLength(3);
  });

  it('12. warns when user picks a partial province code without selecting cities', () => {
    const res = evaluate240hTransit({ ...baseValidUS, stayTargets: ['SC'] });
    expect(res.verdict).toBe('ELIGIBLE_WITH_WARNINGS');
    expect(res.warnings.some((w) => w.code === 'PARTIAL_PROVINCE_SELECT_CITY_SC')).toBe(true);
  });

  it('13. computes UTC+8 midnight boundary accurately (23:30 vs 00:15 arrival)', () => {
    const lateNight = calculate240hClock('2027-03-10T23:30', '2027-03-20T23:30');
    const afterMidnight = calculate240hClock('2027-03-11T00:15', '2027-03-21T20:00');
    expect(lateNight?.deadlineCST).toBe('2027-03-21 00:00 CST');
    expect(lateNight?.isWithin240h).toBe(true);
    expect(afterMidnight?.deadlineCST).toBe('2027-03-22 00:00 CST');
    expect(afterMidnight?.isWithin240h).toBe(true);
  });

  it('14. blocks 1 minute past 240h deadline and warns when buffer is under 6h', () => {
    const over = evaluate240hTransit({ ...baseValidUS, exitDateTime: '2027-03-21T00:01' });
    const tight = evaluate240hTransit({ ...baseValidUS, exitDateTime: '2027-03-20T20:00' });
    expect(over.verdict).toBe('INELIGIBLE');
    expect(tight.verdict).toBe('ELIGIBLE_WITH_WARNINGS');
    expect(tight.warnings.some((w) => w.code === 'TIGHT_DEADLINE_BUFFER')).toBe(true);
  });

  it('15. enforces passport validity and ticket structure rules', () => {
    const lt3 = evaluate240hTransit({ ...baseValidUS, passportValidity: 'lt3' });
    const sep = evaluate240hTransit({ ...baseValidUS, passportValidity: '3to6', ticketStructure: 'separate_pnr' });
    const unbooked = evaluate240hTransit({ ...baseValidUS, ticketStructure: 'unbooked' });
    expect(lt3.verdict).toBe('INELIGIBLE');
    expect(sep.verdict).toBe('ELIGIBLE_WITH_WARNINGS');
    expect(sep.warnings).toHaveLength(2);
    expect(unbooked.verdict).toBe('INELIGIBLE');
  });

  it('16. encodes shareable state in #hash fragment on merged /visa/240-hour-transit-without-visa/ URL', () => {
    const url = buildShareUrl({ ...baseValidUS, airlineIata: 'UA', ticketStructure: 'separate_pnr' });
    expect(url.startsWith('https://explorechinatrip.com/visa/240-hour-transit-without-visa/#')).toBe(true);
    expect(url.includes('?')).toBe(false);

    const hash = new URL(url).hash;
    const parsed = parseShareHash(hash);
    expect(parsed.passport).toBe('US');
    expect(parsed.airlineIata).toBe('UA');
    expect(parsed.ticketStructure).toBe('separate_pnr');

    const res = evaluate240hTransit(baseValidUS);
    const md = buildRedditMarkdown(baseValidUS, res, url);
    expect(md).toContain('ELIGIBLE');
    expect(md).toContain(url);
  });
});
