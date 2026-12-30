import { toolAction } from '../lib/metrics';
import { useState, useEffect } from 'react';
import { evaluateTripDates, buildBookingCalendarIcs, type BookingAlert } from '../lib/tools/date-planner';
import { bookingWindows } from '../lib/tools/holidays-2027.json';
import { LocalHelp } from './ToolFields';

function download(alerts: BookingAlert[]) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([buildBookingCalendarIcs(alerts)], { type: 'text/calendar;charset=utf-8' }));
  a.download = 'china-booking-reminders.ics';
  a.click();
  toolAction('calendar_export');
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function countdown(iso: string, now: number) {
  const m = Math.ceil((Date.parse(iso) - now) / 60000);
  return m <= 0 ? 'Release time has passed' : Math.floor(m / 1440) + 'd ' + Math.floor(m / 60) % 24 + 'h ' + m % 60 + 'm to go';
}
const stations = bookingWindows.hsr12306.stationPresets;
const first = '2027-01-01';
const last = '2027-12-31';
const example = { start: '2027-03-10', end: '2027-03-16', visit: '2027-03-12', station: stations[0].id };

function validDate(value: string) {
  return /^2027-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value))
    &&
    new Date(value).toISOString().slice(0, 10) === value;
}
function isPlan({ start, end, visit, station }: typeof example) {
  return validDate(start) && validDate(end) && start <= end
    &&
    (!visit || (validDate(visit) && start <= visit && visit <= end))
    &&
    stations.some(s => s.id === station);
}

export default function DatePlanner() {
  const [plan, setPlan] = useState(example);
  const [notice, setNotice] = useState('');
  const [manual, setManual] = useState('');
  const [now, setNow] = useState(0);
  const [zone, setZone] = useState('UTC');
  useEffect(() => {
    function restore() {
      const hash = new URLSearchParams(window.location.hash.slice(1));
      const shared = {
        start: hash.get('start') || '',
        end: hash.get('end') || '',
        visit: hash.get('visit') || '',
        station: hash.get('station') || '',
      };
      const valid = isPlan(shared);
      setPlan(valid ? shared : example);
      setNotice(hash.has('start') && !valid ? 'Invalid shared dates or station. Showing the example.' : '');
      setManual('');
    }
    restore();
    setZone(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 30000);
    window.addEventListener('hashchange', restore);
    return () => {
      clearInterval(timer);
      window.removeEventListener('hashchange', restore);
    };
  }, []);
  function change(fields: Partial<typeof example>) {
    setPlan({ ...plan, ...fields });
    setNotice('');
    setManual('');
    if (window.location.hash) history.replaceState(null, '', window.location.pathname);
  }
  async function share() {
    const hash = '#' + new URLSearchParams(plan).toString();
    const url = window.location.origin + window.location.pathname + hash;
    history.replaceState(null, '', window.location.pathname + hash);
    try {
      await navigator.clipboard.writeText(url);
      setNotice('Link copied.');
      setManual('');
    } catch {
      setNotice('Copy the link below.');
      setManual(url);
    }
  }
  const { start, end, visit, station } = plan;
  const ok = isPlan(plan);
  const r = ok
    ? evaluateTripDates({
      startDate: start,
      endDate: end,
      forbiddenCityDate: visit,
      hsrStationId: station,
      userTimeZone: zone
    })
    : null;
  const alerts = (r?.bookingAlerts ?? []).filter(a => a.id.startsWith('HSR_') || a.id === 'FORBIDDEN_CITY').map(a => ({ ...a, note: 'Confirm the release with the operator. Times are planning estimates.' }));
  const open = alerts.filter(a => !a.closedWarning);
  return <section className="tool">
    <h2>Check your 2027 dates</h2>
    {plan === example && <p>Example dates · Choose your own trip below.</p>}
    <div className="fields">
      <label>Trip start / first train
        <input
          type="date"
          min={first}
          max={last}
          value={start}
          onChange={e => change({ start: e.target.value })}
        />
      </label>
      <label>Trip end
        <input
          type="date"
          min={start || first}
          max={last}
          value={end}
          onChange={e => change({ end: e.target.value })}
        />
      </label>
      <label>Departure station
        <select value={station} onChange={e => change({ station: e.target.value })}>{stations.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
      </label>
      <label>Forbidden City (optional)
        <input
          type="date"
          min={start || first}
          max={end || last}
          value={visit}
          onChange={e => change({ visit: e.target.value })}
        />
      </label>
    </div>
    <p className="fine">
      {now ? "Your time zone is " + zone + "." : "Times shown in UTC until your time zone loads."} Station release times are presets. Confirm them in 12306 before relying on a reminder.</p>
    {start && end && !ok && <p role="alert">Use dates in 2027, with the visit between your start and end dates.</p>}
    {r &&
      <div className="result" aria-live="polite">
        <h3 data-crowd={r.overallCrowdLevel}>{r.tripDays} days · {r.overallCrowdLevel.toUpperCase()} crowd outlook</h3>
        {r.overlappingHolidays.map(h => <p key={h.id}>{h.name} · {h.startDate} – {h.endDate} {h.isRushEdgeOnly ? '(adjacent travel rush)' : ''}</p>)}
        {r.overlapsSummerSchoolPeak && <p>Summer school break may increase demand.</p>}
        {r.overlappingMakeupWorkdays.map(w => <p key={w.date}>Makeup working day · {w.date} ({w.weekday})</p>)}
        {r.overallCrowdLevel === 'green' && <p>No flagged holiday rush. Local events can still fill rooms.</p>}
        {alerts.map(a => <div className="drop" key={a.id}>
          <strong>{a.title}</strong>
          {a.closedWarning
            ? <p role="alert">{a.closedWarning} Excluded from the calendar.</p>
            : <p>{a.releaseCST} (UTC+8)
              <br />
              {a.releaseLocalFormatted} · {now ? countdown(a.releaseUtcIso, now) : 'Local countdown available with JavaScript'}
            </p>}
        </div>)}
        <div className="actions">
          <button onClick={() => download(open)}>Download reminders (.ics)</button>
          <button type="button" onClick={share}>Copy date plan link</button>
        </div>
        <p className="fine">Anyone with the link can read your trip dates and departure station. Times adapt to the viewer’s time zone.</p>
        <p role="status">{notice}</p>
        {manual && <textarea readOnly aria-label="Date plan link" value={manual} />}

        {r.overallCrowdLevel === 'red' && <LocalHelp reason="Traveling during a peak holiday?" />}
      </div>}
  </section>;
}
