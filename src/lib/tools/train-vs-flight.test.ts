import { describe, expect, it } from 'vitest';
import { compareTrainVsFlight } from './train-vs-flight';

describe('China High-Speed Rail vs Flight Door-to-Door Calculator', () => {
  it('1. recommends HSR on short/medium corridors like Beijing -> Xi\'an and Guangzhou -> Guilin', () => {
    const bjsXiy = compareTrainVsFlight({ fromCity: 'BJS', toCity: 'XIY' });
    const canKwl = compareTrainVsFlight({ fromCity: 'CAN', toCity: 'KWL' });
    expect(bjsXiy?.verdict).toBe('TAKE_TRAIN');
    expect(canKwl?.verdict).toBe('TAKE_TRAIN');
    expect(canKwl!.train.doorToDoorMins).toBeLessThan(canKwl!.flight.doorToDoorMins);
  });

  it('2. supports bidirectional city lookup (SHA -> BJS matches BJS -> SHA)', () => {
    const fwd = compareTrainVsFlight({ fromCity: 'BJS', toCity: 'SHA' });
    const rev = compareTrainVsFlight({ fromCity: 'SHA', toCity: 'BJS' });
    expect(fwd?.pairId).toBe('BJS-SHA');
    expect(rev?.pairId).toBe('BJS-SHA');
    expect(rev?.fromCityName).toBe('Shanghai');
    expect(rev?.toCityName).toBe('Beijing');
  });

  it('3. recommends flying on long-haul corridors (Shanghai -> Chengdu, Beijing -> Guangzhou)', () => {
    const shaCtu = compareTrainVsFlight({ fromCity: 'SHA', toCity: 'CTU' });
    const bjsCan = compareTrainVsFlight({ fromCity: 'BJS', toCity: 'CAN' });
    expect(shaCtu?.verdict).toBe('TAKE_FLIGHT');
    expect(bjsCan?.verdict).toBe('TAKE_FLIGHT');
    expect(shaCtu!.timeSavedMins).toBeGreaterThan(200);
  });

  it('4. handles train-only corridors cleanly without inventing flight times (Shanghai -> Suzhou)', () => {
    const res = compareTrainVsFlight({ fromCity: 'SHA', toCity: 'SZV' });
    expect(res?.verdict).toBe('TAKE_TRAIN');
    expect(res?.flight.available).toBe(false);
    expect(res?.flight.doorToDoorMins).toBe(0);
  });

  it('5. adds border clearance buffer for Hong Kong West Kowloon cross-border rail', () => {
    const res = compareTrainVsFlight({ fromCity: 'CAN', toCity: 'HKG' });
    expect(res?.train.segments.preBoardMins).toBeGreaterThanOrEqual(70);
  });

  it('6. adjusts true cost and door-to-door time for family_luggage travel style', () => {
    const solo = compareTrainVsFlight({ fromCity: 'BJS', toCity: 'SHA', travelStyle: 'solo_light' })!;
    const family = compareTrainVsFlight({ fromCity: 'BJS', toCity: 'SHA', travelStyle: 'family_luggage' })!;
    expect(family.flight.doorToDoorMins).toBeGreaterThan(solo.flight.doorToDoorMins);
    expect(family.flight.trueCostUsdMin).toBeGreaterThan(solo.flight.trueCostUsdMin);
  });

  it('7. returns null for identical origin/destination or unsupported pair', () => {
    expect(compareTrainVsFlight({ fromCity: 'BJS', toCity: 'BJS' })).toBeNull();
    expect(compareTrainVsFlight({ fromCity: 'DAT', toCity: 'LJG' })).toBeNull();
  });
});
