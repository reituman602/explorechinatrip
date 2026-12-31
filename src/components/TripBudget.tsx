import { useEffect, useState } from 'react';
import {
  admissions, roomBenchmarks, type AdmissionKey, calculateBudget, exampleBudget, keys, priceFields, wallOptions, type Budget,
} from '../lib/tools/trip-budget';
import { LocalHelp } from './ToolFields';

const yuan = (fen: number) => '¥' + (fen / 100).toLocaleString('en-US', {
  minimumFractionDigits: 2, maximumFractionDigits: 2,
});

export default function TripBudget() {
  const [input, setInput] = useState<Budget>(exampleBudget);
  const [multiCity, setMultiCity] = useState(false);
  const [scenario, setScenario] = useState(0);
  const [saved, setSaved] = useState<Budget[]>(() => roomBenchmarks.map(() => exampleBudget));
  const plans = saved.map((draft, i) => i === scenario ? input : {
    ...draft, days: input.days, rooms: input.rooms, travelers: input.travelers,
  });
  const reference = roomBenchmarks[scenario];
  const visits = input.visits ?? [];
  useEffect(() => {
    function restoreDays() {
      const days = new URLSearchParams(window.location.hash.slice(1)).get('days');
      if (days === '9') {
        const southwest: Budget = { ...exampleBudget, days, wall:'skip', visits:['panda'] };
        setSaved(roomBenchmarks.map(() => southwest));
        setInput(southwest);
        setScenario(0);
        setMultiCity(true);
      } else if (days && ['7', '10', '14'].includes(days)) {
        setInput(current => ({...current, days}));
      }
    }
    restoreDays();
    window.addEventListener('hashchange', restoreDays);
    return () => window.removeEventListener('hashchange', restoreDays);
  }, []);

  function change(values: Partial<Budget>) {
    setInput(current => ({...current, ...values}));
    if ('days' in values && window.location.hash.startsWith('#days=')) {
      history.replaceState(null, '', window.location.pathname);
    }
  }
  const result = calculateBudget(input);
  return <section className="tool budget">
    <h2>Build your budget in yuan</h2>
    <p>For a quick start, choose a trip length. Change the group size and enter the prices you found.</p>
    <div className="actions">
      {[7, 9, 10, 14].map(days => <button className="choice" type="button" key={days}
        aria-pressed={input.days === String(days)}
        onClick={() => change({days:String(days)})}>{days} days</button>)}
    </div>
    <div className="fields counts">
      {(['days','travelers','rooms'] as const).map(key => <label key={key}>
        {{days:'Days',travelers:'Travelers',rooms:'Rooms'}[key]}
        <input type="number" inputMode="numeric" min="1" max={key === 'days' ? 90 : 50} step="1"
          value={input[key]} onChange={e => change({[key]:e.target.value})}/>
      </label>)}
    </div>
    {!result.error && <p className="fine">{result.nights} overnight stays · Enter an average nightly rate across your hotels.</p>}
    <h3>Which plan are you pricing?</h3>
    <p className="fine">Trip length, rooms and group size apply to all three plans. Edit prices and tickets separately in each. Check which admissions are selected before comparing totals.</p>
    <div className="scenarios">
      {plans.map((draft, i) => {
        const costs = calculateBudget(draft);
        return <button className="choice" key={i} type="button" aria-pressed={scenario === i}
          onClick={() => { setSaved(plans); setInput(draft); setScenario(i); }}>
          {roomBenchmarks[i].name}
          {costs.error !== undefined ? <small>Check inputs</small> : <>
            <strong>{yuan(costs.total)}</strong>
            <small>{costs.missing.length ? 'Partial' : 'Group total'}</small>
          </>}
        </button>;
      })}
    </div>
    {input.days !== '1' && <>
      <p className="fine">Optional <a href="#price-notes">2024 Beijing average</a> for a {reference.stars}-star room. This replaces the hotel rate for every night in {reference.name}. Use actual rates for other cities.</p>
      <button className="choice" type="button" onClick={() => change({room:reference.room})}>Use ¥{reference.room} per room per night</button>
    </>}
    <label>Mutianyu tickets per traveler
      <select value={input.wall} onChange={e => change({wall:e.target.value as Budget['wall']})}>
        {Object.entries(wallOptions).map(([key, item]) =>
          <option key={key} value={key}>{item.label}{item.yuan ? ' · ¥'+item.yuan : ''}</option>)}
      </select>
    </label>
    <p className="fine">Standard adult reference rates from the <a href="https://en.mutianyugreatwall.com/pdf/one-day#page=4">official visitor guide</a>. For mixed fares or a package, exclude this line and add the actual group bill to Other costs.</p>
    <label>Forbidden City per traveler
      <select value={visits.find(key=>key!=='panda') ?? ''} onChange={e => {
        const season = e.target.value as AdmissionKey;
        const other = visits.filter(key=>key==='panda');
        change({visits:season ? [...other,season] : other});
      }}>
        <option value="">Exclude or already bundled</option>
        {(['palaceLow','palaceHigh'] as const).map(key =>
          <option key={key} value={key}>{admissions[key].label} · ¥{admissions[key].yuan}</option>)}
      </select>
    </label>
    <label><input type="checkbox" checked={visits.includes('panda')}
      onChange={e=>change({visits:e.target.checked ? [...visits,'panda'] : visits.filter(key=>key!=='panda')})}/>
      Chengdu Panda Base · ¥{admissions.panda.yuan} per traveler</label>
    <p className="fine">These are standard adult admissions. Skip tickets already in a package. <a href="#price-notes">Check rates and dates</a>.</p>
    <div className="fields">
      {keys.map(key => <label key={key}>{priceFields[key][0]}
        <small> · {priceFields[key][1]}</small>
        <input inputMode="decimal" type="text" maxLength={11} placeholder="Not priced"
          disabled={key === 'room' && input.days === '1'} value={input[key]}
          onChange={e => change({[key]:e.target.value})}/>
      </label>)}
    </div>
    <p className="fine">Leave unknown costs blank. Enter 0 for anything included elsewhere or unnecessary. Amounts stay in this tab and clear on reload.</p>
    <div className="result" aria-live="polite">
      {result.error !== undefined ? <p role="alert">{result.error}</p> : <>
        <span className="eyebrow">{result.missing.length ? 'Known costs only' : 'Your trip estimate'}</span>
        <h3>{yuan(result.total)} <small>for the group</small></h3>
        <p>{yuan(result.perPerson)} per traveler · {yuan(result.perDay)} per traveler per day</p>
        {result.lines.map(row => <div className="line-item" key={row.label}>
          <span>{row.label} <small>({row.times} × {yuan(row.unit)})</small></span>
          <strong>{yuan(row.fen)}</strong>
        </div>)}
        {result.missing.length > 0 && <p><strong>Still unpriced</strong> · {result.missing.join(', ')}</p>}
      </>}
    </div>
    {__INQUIRIES_OPEN__ && <label><input type="checkbox" checked={multiCity} onChange={e=>setMultiCity(e.target.checked)}/> My trip connects cities in different provinces.</label>}
    {multiCity && !result.error && <LocalHelp reason="Need help pricing transfers across provinces?"/>}
    <button className="choice" type="button" onClick={() => {
      change({...exampleBudget, visits:[], wall:'skip'});
      setSaved(roomBenchmarks.map(()=>({...exampleBudget,wall:'skip'})));
      setScenario(0);
      setMultiCity(false);
    }}>Reset all three plans and clear prices</button>
  </section>;
}
