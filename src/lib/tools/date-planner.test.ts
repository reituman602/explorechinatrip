import { describe, expect, it } from 'vitest';
import { buildBookingCalendarIcs, evaluateTripDates } from './date-planner';

describe('2027 China Trip Date Planner & Booking Calculator', () => {
  it('1. flags Spring Festival 9-day holiday (Feb 5-13, 2027) as RED and detects both makeup Sundays', () => {
    const res = evaluateTripDates({
      startDate: '2027-01-30',
      endDate: '2027-02-15',
      userTimeZone: 'America/New_York',
    });
    expect(res.overallCrowdLevel).toBe('red');
    expect(res.overlappingHolidays.some((h) => h.id === 'SPRING_FESTIVAL_2027')).toBe(true);
    expect(res.overlappingMakeupWorkdays.map((m) => m.date)).toEqual(['2027-01-31', '2027-02-14']);
  });

  it('2. flags National Day Golden Week (Oct 1-7, 2027) and detects Sep 26 & Oct 9 makeup workdays', () => {
    const res = evaluateTripDates({
      startDate: '2027-09-25',
      endDate: '2027-10-10',
    });
    expect(res.overallCrowdLevel).toBe('red');
    expect(res.overlappingMakeupWorkdays.map((m) => m.date)).toEqual(['2027-09-26', '2027-10-09']);
  });

  it('3. marks calm shoulder-season dates in March 2027 as GREEN with zero holiday overlap', () => {
    const res = evaluateTripDates({
      startDate: '2027-03-10',
      endDate: '2027-03-19',
    });
    expect(res.overallCrowdLevel).toBe('green');
    expect(res.overlappingHolidays).toHaveLength(0);
    expect(res.tripDays).toBe(10);
  });

  it('4. calculates 12306 T-14 release timestamp accurately in UTC (Shanghai Hongqiao 13:30 CST)', () => {
    const res = evaluateTripDates({
      startDate: '2027-03-20',
      endDate: '2027-03-25',
      hsrStationId: 'SH_HONGQIAO',
      userTimeZone: 'UTC',
    });
    const hsr = res.bookingAlerts[0];
    expect(hsr.releaseCST).toBe('2027-03-06 13:30 CST');
    expect(hsr.releaseUtcIso).toBe('2027-03-06T05:30:00.000Z');
  });

  it('5. warns when Forbidden City visit falls on a non-holiday Monday (2027-03-15)', () => {
    const res = evaluateTripDates({
      startDate: '2027-03-14',
      endDate: '2027-03-18',
      forbiddenCityDate: '2027-03-15',
    });
    const fc = res.bookingAlerts.find((a) => a.id === 'FORBIDDEN_CITY');
    expect(fc?.releaseCST).toBe('2027-03-08 20:00 CST');
    expect(fc?.closedWarning).toContain('CLOSED on Mondays');
  });

  it('6. does NOT emit Monday closure warning on a national holiday Monday (Qingming 2027-04-05)', () => {
    const res = evaluateTripDates({
      startDate: '2027-04-03',
      endDate: '2027-04-06',
      forbiddenCityDate: '2027-04-05',
    });
    const fc = res.bookingAlerts.find((a) => a.id === 'FORBIDDEN_CITY');
    expect(fc?.closedWarning).toBeUndefined();
  });

  it('7. exports a valid RFC 5545 .ics calendar payload with 15-minute VALARM reminders', () => {
    const res = evaluateTripDates({
      startDate: '2027-03-20',
      endDate: '2027-03-25',
      forbiddenCityDate: '2027-03-22',
    });
    const ics = buildBookingCalendarIcs(res.bookingAlerts);
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('END:VCALENDAR');
    expect(ics).toContain('TRIGGER:-PT15M');
    expect(ics).toContain('FORBIDDEN_CITY-2027-03-22@explorechinatrip.com');
  });
});
