import { toolAction } from '../lib/metrics';
import { useEffect, useState, type FormEvent } from 'react';
import { buildRedditMarkdown, buildShareUrl, evaluate240hTransit, parseShareHash, type TransitCheckInput } from '../lib/twov/engine';
import data from '../lib/twov/rules.2026-08-20.json';
import { LocalHelp } from './ToolFields';

import regions from '../lib/twov/regions.json';
import { RegionField } from './RegionField';

const example: TransitCheckInput = {
  passport: 'US',
  passportValidity: 'gt6',
  fromRegion: 'US',
  toRegion: 'JP',
  entryPort: 'PEK',
  exitPort: 'PEK',
  ticketStructure: 'single_pnr',
  stayTargets: []
};
const areas = [
  ...data.provinces.flatMap(p => [
    { id: p.code, name: p.name + (p.scope === 'partial' ? ' (select city below)' : '') },
    ...(p.permittedCities ?? []),
    ...(p.restrictedTraps ?? [])
  ]),
  ...data.excludedProvinces.flatMap(p => [{ id: p.code, name: p.name }, ...p.popularSpots])
];
const ports = data.ports.map(p => <option key={p.code} value={p.code}>{p.name} ({p.code})</option>);
const verdicts = {
  SHORT_CIRCUIT_30D: 'Check a separate visa waiver first',
  ELIGIBLE: 'Route passes the transit checks',
  ELIGIBLE_WITH_WARNINGS: 'Possible transit with warnings',
  INELIGIBLE: 'Route fails the transit checks'
};

function valid(i: TransitCheckInput) {
  const validDate = (s?: string) => !s ||
    (/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(s) &&
      Number.isFinite(Date.parse(s + 'Z')) &&
      new Date(s + 'Z').toISOString().slice(0, 16) === s);
  return [i.passport, i.fromRegion, i.toRegion].every(v => /^[A-Z]{2}$/.test(v) && Object.hasOwn(regions, v)) &&
    data.ports.some(p => p.code === i.entryPort) &&
    (data.ports.some(p => p.code === i.exitPort) || i.exitPort === 'GD_OTHER_OPEN') &&
    i.stayTargets.every(id => areas.some(a => a.id === id)) &&
    typeof i.ticketStructure === 'string' &&
    validDate(i.entryDateTime) &&
    validDate(i.exitDateTime) &&
    ((!i.entryDateTime && !i.exitDateTime) ||
      (i.entryDateTime && i.exitDateTime && i.entryDateTime < i.exitDateTime));
}

export default function TwovChecker({ contextual }: { contextual: boolean; }) {
  const [i, setInput] = useState(example);
  const [checked, setChecked] = useState(true);
  const [revision, setRevision] = useState(0);
  const [sample, setSample] = useState(true);
  const [error, setError] = useState('');
  const [copy, setCopy] = useState('');
  const [manual, setManual] = useState('');
  useEffect(() => {
    function restore() {
      if (window.location.hash === '#route=chengdu-zhangjiajie') {
        setInput({ ...example, passport: '', fromRegion: '', toRegion: '', entryPort: 'TFU',
          exitPort: 'DYG', stayTargets: ['SC_CHENGDU', 'CQ', 'HN'] });
        setChecked(false);
        setSample(false);
        setError('');
        setCopy('');
        setManual('');
        setRevision(value => value + 1);
        return;
      }
      const saved = parseShareHash(window.location.hash);
      const draft = { ...example, ...saved };
      const params = new URLSearchParams(window.location.hash.slice(1));
      const complete = ['p', 'from', 'to'].every(key => /^[A-Za-z]{2}$/.test(params.get(key) ?? ''))
        && params.has('in') && params.has('out');
      const ok = complete && !!valid(draft);
      setInput(ok ? draft : example);
      setChecked(ok || !saved.passport);
      setSample(!ok);
      setRevision(value => value + 1);
      setError(saved.passport && !ok ? 'This shared route is incomplete or invalid. Enter it again.' : '');
      setCopy('');
      setManual('');
    }
    restore();
    window.addEventListener('hashchange', restore);
    return () => window.removeEventListener('hashchange', restore);
  }, []);
  function patch(change: Partial<TransitCheckInput>) {
    setSample(false);
    setInput({ ...i, ...change });
    setChecked(false);
    setError('');
    setCopy('');
    setManual('');
    if (window.location.hash) history.replaceState(null, '', window.location.pathname);
  }
  function check(e: FormEvent) {
    e.preventDefault();
    if (!valid(i)) {
      setError('Choose countries from the lists and supply both times in order, or leave both blank.');
      return;
    }
    history.replaceState(null, '', window.location.pathname + new URL(buildShareUrl(i)).hash);
    setSample(false);
    setChecked(true);
    toolAction('transit_check');
  }
  async function write(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopy('Copied.');
      setManual('');
    }
    catch {
      setManual(value);
      setCopy('Copy the text below.');
    }
  }
  const result = checked ? evaluate240hTransit(i) : null;
  const url = buildShareUrl(i);
  const transit = result?.verdict !== 'SHORT_CIRCUIT_30D';
  function country(field: 'passport' | 'fromRegion' | 'toRegion', label: string) {
    return <RegionField
      key={field + revision}
      field={field}
      label={label}
      initial={i[field]}
      change={code => patch({ [field]: code })}
    />;
  }
  return <section className="tool">
    <h2>240-hour transit checker</h2>
    <p>Check the ports and passport validity. Enter the two places immediately before and after mainland China. Search by country name. If your passport is missing, choose Other to check separate entry rules.</p>
    <form onSubmit={check}>
      <div className="fields">
        {country('passport', 'Ordinary passport')}
        <label>Validity at arrival
          <select
            value={i.passportValidity}
            onChange={e => patch({ passportValidity: e.target.value as TransitCheckInput['passportValidity'] })}
          >
            <option value="gt6">Over 6 months</option>
            <option value="3to6">3–6 months</option>
            <option value="lt3">Under 3 months</option>
          </select>
        </label>
        {country('fromRegion', 'Arriving from')}{country('toRegion', 'Next country or region')}
        <label>Entry port
          <select value={i.entryPort} onChange={e => patch({ entryPort: e.target.value })}>{ports}</select>
        </label>
        <label>Exit port
          <select value={i.exitPort} onChange={e => patch({ exitPort: e.target.value })}>{ports}
            <option value="GD_OTHER_OPEN">Other open Guangdong port</option>
          </select>
        </label>
        <label>Arrival (UTC+8)
          <input
            type="datetime-local"
            value={i.entryDateTime ?? ''}
            onChange={e => patch({ entryDateTime: e.target.value })}
          />
        </label>
        <label>Departure (UTC+8)
          <input
            type="datetime-local"
            value={i.exitDateTime ?? ''}
            onChange={e => patch({ exitDateTime: e.target.value })}
          />
        </label>
        <label>Add a stop ({i.stayTargets.length}/10)
          <select
            value=""
            disabled={i.stayTargets.length >= 10}
            onChange={e => patch({ stayTargets: [...i.stayTargets, e.target.value] })}
          >
            <option disabled value="">City or region</option>
            {areas.map(a => <option key={a.id} value={a.id} disabled={i.stayTargets.includes(a.id)}>{a.name}</option>)}
          </select>
        </label>
        <label>Onward booking
          <select
            value={i.ticketStructure}
            onChange={e => patch({ ticketStructure: e.target.value as TransitCheckInput['ticketStructure'] })}
          >
            <option value="single_pnr">One confirmed booking</option>
            <option value="separate_pnr">Separate bookings</option>
            <option value="rail_ferry_exit">Rail or ferry</option>
            <option value="unbooked">Unconfirmed</option>
          </select>
        </label>
      </div>
      {i.stayTargets.map(id => <button
        className="chip"
        key={id}
        type="button"
        onClick={() => patch({ stayTargets: i.stayTargets.filter(t => t !== id) })}
      >{areas.find(a => a.id === id)?.name} ×</button>)}
      <label>
        <input
          type="checkbox"
          checked={!!i.hasChinaTechStop}
          onChange={e => patch({ hasChinaTechStop: e.target.checked })}
        /> Additional mainland stop on my flight</label>
      <label>
        <input
          type="checkbox"
          checked={!!i.forceTwovCheck}
          onChange={e => patch({ forceTwovCheck: e.target.checked })}
        /> Test transit even if a separate waiver may apply</label>
      <p className="fine">Checking puts these trip details in the link fragment. Anyone with the link can read them.</p>
      <button>Check my route</button>
    </form>
    {error && <p role="alert">{error}</p>}
    {result &&
      <div className="result" aria-live="polite">
        <h3>{sample && 'Example · '}{verdicts[result.verdict]}</h3>
        {transit && !result.clock && <p>Time limit unchecked. Add both dates to test the deadline.</p>}
        {transit && result.clock &&
          <div>
            <p>China time (UTC+8) · {result.clock.clockStartsCST} → {result.clock.deadlineCST}</p>
            <progress max="240" value={Math.min(result.clock.hoursUsedAfterClockStart, 240)} aria-label="Hours used in 240-hour transit window" /> {result.clock.bufferHours} h remaining at departure</div>}
        {[...result.hardFails, ...result.warnings, ...result.infos].map((hit, k) => <p key={k}><strong>{hit.title}</strong> {hit.detail} {hit.fixHint}</p>)}
        <p>This covers only the stops you entered. Check any omitted stops and confirm with the airline and 12367.</p>
        <details>
          <summary>Show check-in agent</summary>
          <p>{i.passport} · {i.fromRegion} → {i.entryPort} → {i.exitPort} → {i.toRegion}
            <br />
            {i.entryDateTime} / {i.exitDateTime} (UTC+8)</p>
          Please verify my documents and onward itinerary for this route.
          <p lang="zh">请核对我的旅行证件和后续行程，确认是否符合中国入境或过境免签条件。本卡不是入境许可。</p>
          <a href={data.meta.officialSources[0].url}>NIA policy ↗</a>
        </details>
        <div className="actions">
          <button onClick={() => write(url)}>Copy shareable #hash link</button>
          <button
            onClick={() => write(result.shortCircuitReason === 'mutual_visa_free'
              ? 'Check bilateral terms for this route. ' + url
              : buildRedditMarkdown(i, result, url))}
          >Copy Reddit Markdown</button>
        </div>
        <p>{copy}</p>
        {manual && <textarea aria-label="Copy manually" readOnly value={manual} />}
        {contextual && transit && result.commercialHooks.isCrossProvince && result.verdict !== 'INELIGIBLE' &&
          <LocalHelp reason="Connecting several regions?" />}
      </div>}
  </section>;
}
