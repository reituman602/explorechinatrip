import defaultData from './holidays-2027.json';

export type CrowdLevel = 'green' | 'amber' | 'red';

export interface DatePlannerInput {
  startDate: string;                // 'YYYY-MM-DD'
  endDate: string;                  // 'YYYY-MM-DD'
  hsrStationId?: string;            // e.g. 'BJ_SOUTH', 'SH_HONGQIAO'
  forbiddenCityDate?: string;       // Optional 'YYYY-MM-DD'
  userTimeZone?: string;            // IANA tz, e.g. 'America/Los_Angeles'
}

export interface BookingAlert {
  id: string;
  title: string;
  targetDate: string;               // YYYY-MM-DD visit/travel date
  releaseCST: string;               // 'YYYY-MM-DD HH:mm CST'
  releaseUtcIso: string;            // ISO UTC string for accurate local conversion & .ics
  releaseLocalFormatted: string;    // Formatted in userTimeZone
  closedWarning?: string;
  note: string;
}

export interface DatePlannerResult {
  overallCrowdLevel: CrowdLevel;
  tripDays: number;
  overlappingHolidays: Array<{
    id: string;
    name: string;
    chineseName: string;
    startDate: string;
    endDate: string;
    crowdLevel: CrowdLevel;
    advice: string;
    isRushEdgeOnly: boolean;
  }>;
  overlappingMakeupWorkdays: Array<{
    date: string;
    weekday: string;
    relatedHoliday: string;
    note: string;
  }>;
  overlapsSummerSchoolPeak: boolean;
  bookingAlerts: BookingAlert[];
  commercialHooks: Array<'refundable_hotel' | 'hsr_prebook' | 'great_wall_guide' | 'esim'>;
  verifiedDate: string;
}

export type HolidaysData = typeof defaultData;

const CST_OFFSET_MS = 8 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

function parseYMD(ymd: string): { y: number; m: number; d: number; utcMidnightMs: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!m) return null;
  const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
  const utcMidnightMs = Date.UTC(y, mo - 1, d);
  if (Number.isNaN(utcMidnightMs)) return null;
  return { y, m: mo, d, utcMidnightMs };
}

function formatYMD(utcMs: number): string {
  const dt = new Date(utcMs);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

function rangesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart <= bEnd && bStart <= aEnd;
}

function isMonday(ymd: string): boolean {
  const p = parseYMD(ymd);
  if (!p) return false;
  return new Date(p.utcMidnightMs).getUTCDay() === 1;
}

function isPublicHolidayDate(ymd: string, data: HolidaysData): boolean {
  return data.holidays.some((h) => ymd >= h.startDate && ymd <= h.endDate);
}

function computeReleaseUtc(targetYmd: string, daysBefore: number, timeCST: string): {
  releaseCST: string;
  releaseUtcIso: string;
  utcMs: number;
} {
  const parsed = parseYMD(targetYmd)!;
  const [hh, mm] = timeCST.split(':').map(Number);
  const releaseDayUtcMs = parsed.utcMidnightMs - daysBefore * DAY_MS;
  const releaseDayYmd = formatYMD(releaseDayUtcMs);
  const rParsed = parseYMD(releaseDayYmd)!;
  const utcMs = Date.UTC(rParsed.y, rParsed.m - 1, rParsed.d, hh, mm, 0) - CST_OFFSET_MS;
  return {
    releaseCST: `${releaseDayYmd} ${timeCST} CST`,
    releaseUtcIso: new Date(utcMs).toISOString(),
    utcMs,
  };
}

function formatInTimeZone(utcMs: number, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      timeZoneName: 'short',
    }).format(new Date(utcMs));
  } catch {
    return new Date(utcMs).toISOString();
  }
}

export function evaluateTripDates(
  input: DatePlannerInput,
  data: HolidaysData = defaultData
): DatePlannerResult {
  const start = parseYMD(input.startDate);
  const end = parseYMD(input.endDate);
  if (!start || !end || end.utcMidnightMs < start.utcMidnightMs) {
    throw new Error('Invalid date range: endDate must be on or after startDate (YYYY-MM-DD).');
  }

  const tz = input.userTimeZone || 'America/New_York';
  const tripDays = Math.round((end.utcMidnightMs - start.utcMidnightMs) / DAY_MS) + 1;

  const overlappingHolidays: DatePlannerResult['overlappingHolidays'] = [];
  let overallCrowdLevel: CrowdLevel = 'green';

  for (const h of data.holidays) {
    const hitsCore = rangesOverlap(input.startDate, input.endDate, h.startDate, h.endDate);
    const rushStart = 'rushWindowStart' in h && h.rushWindowStart ? h.rushWindowStart : h.startDate;
    const rushEnd = 'rushWindowEnd' in h && h.rushWindowEnd ? h.rushWindowEnd : h.endDate;
    const hitsRush = rangesOverlap(input.startDate, input.endDate, rushStart, rushEnd);

    if (hitsCore || hitsRush) {
      const level: CrowdLevel = hitsCore ? (h.crowdLevel as CrowdLevel) : 'amber';
      overlappingHolidays.push({
        id: h.id,
        name: h.name,
        chineseName: h.chineseName,
        startDate: h.startDate,
        endDate: h.endDate,
        crowdLevel: level,
        advice: h.advice,
        isRushEdgeOnly: !hitsCore && hitsRush,
      });
      if (level === 'red') overallCrowdLevel = 'red';
      else if (level === 'amber' && overallCrowdLevel === 'green') overallCrowdLevel = 'amber';
    }
  }

  const overlappingMakeupWorkdays = data.makeupWorkdays.filter(
    (m) => m.date >= input.startDate && m.date <= input.endDate
  );

  const overlapsSummerSchoolPeak = rangesOverlap(
    input.startDate,
    input.endDate,
    data.schoolSummerPeak.startDate,
    data.schoolSummerPeak.endDate
  );
  if (overlapsSummerSchoolPeak && overallCrowdLevel === 'green') {
    overallCrowdLevel = 'amber';
  }

  // Build exact booking release countdowns
  const bookingAlerts: BookingAlert[] = [];
  const station =
    data.bookingWindows.hsr12306.stationPresets.find((s) => s.id === input.hsrStationId) ??
    data.bookingWindows.hsr12306.stationPresets[0];

  const hsrRel = computeReleaseUtc(
    input.startDate,
    data.bookingWindows.hsr12306.daysBefore,
    station.releaseTimeCST
  );
  bookingAlerts.push({
    id: `HSR_${station.id}`,
    title: `12306 High-Speed Train Opens (${station.name})`,
    targetDate: input.startDate,
    releaseCST: hsrRel.releaseCST,
    releaseUtcIso: hsrRel.releaseUtcIso,
    releaseLocalFormatted: formatInTimeZone(hsrRel.utcMs, tz),
    note: data.bookingWindows.hsr12306.note,
  });

  if (input.forbiddenCityDate && parseYMD(input.forbiddenCityDate)) {
    const fcDate = input.forbiddenCityDate;
    for (const attr of data.bookingWindows.attractions) {
      const rel = computeReleaseUtc(fcDate, attr.daysBefore, attr.releaseTimeCST);
      const closedWarning =
        attr.closedMondaysExceptHolidays && isMonday(fcDate) && !isPublicHolidayDate(fcDate, data)
          ? `${attr.name} is normally CLOSED on Mondays (except statutory national holidays). Move your visit to Tuesday.`
          : undefined;

      bookingAlerts.push({
        id: attr.id,
        title: `${attr.name} Tickets Open`,
        targetDate: fcDate,
        releaseCST: rel.releaseCST,
        releaseUtcIso: rel.releaseUtcIso,
        releaseLocalFormatted: formatInTimeZone(rel.utcMs, tz),
        closedWarning,
        note: attr.note,
      });
    }
  }

  const commercialHooks: DatePlannerResult['commercialHooks'] =
    overallCrowdLevel === 'red'
      ? ['refundable_hotel', 'hsr_prebook', 'great_wall_guide', 'esim']
      : ['refundable_hotel', 'hsr_prebook', 'esim'];

  return {
    overallCrowdLevel,
    tripDays,
    overlappingHolidays,
    overlappingMakeupWorkdays,
    overlapsSummerSchoolPeak,
    bookingAlerts,
    commercialHooks,
    verifiedDate: data.meta.verifiedDate,
  };
}

function formatIcsUtc(iso: string): string {
  return iso.replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function escapeIcsText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/,/g, '\\,').replace(/;/g, '\\;').replace(/\n/g, '\\n');
}

/**
 * Generates an RFC 5545 .ics calendar file for Apple Calendar / Google Calendar / Outlook
 */
export function buildBookingCalendarIcs(alerts: BookingAlert[]): string {
  const nowStamp = formatIcsUtc(new Date().toISOString());
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ExploreChinaTrip//China Booking Window Planner//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];

  for (const alert of alerts) {
    const startMs = Date.parse(alert.releaseUtcIso);
    const endIso = new Date(startMs + 30 * 60 * 1000).toISOString();
    const uid = `${alert.id}-${alert.targetDate}@explorechinatrip.com`;

    lines.push(
      'BEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTAMP:${nowStamp}`,
      `DTSTART:${formatIcsUtc(alert.releaseUtcIso)}`,
      `DTEND:${formatIcsUtc(endIso)}`,
      `SUMMARY:${escapeIcsText(alert.title + ' (For ' + alert.targetDate + ')')}`,
      `DESCRIPTION:${escapeIcsText(alert.note + ' | Official drop: ' + alert.releaseCST + ' | https://explorechinatrip.com/tools/china-trip-date-planner/')}`,
      'BEGIN:VALARM',
      'TRIGGER:-PT15M',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeIcsText('15 mins until ' + alert.title)}`,
      'END:VALARM',
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}
