import PartnerBanner, { type Offer } from './PartnerBanner';
import { useEffect, useState } from 'react';
import { type TravelStyle } from '../lib/tools/train-vs-flight';
import { pairs, cities } from '../lib/tools/city-pairs.json';
import { compareTransfers, blankTimes, transferLabels, type TransferKey } from '../lib/tools/rail-transfers';

import { LocalHelp } from './ToolFields';

// TODO_VERIFY: Confirm 30 live fare pairs, transfer costs and bag fees before publishing prices.
const name = (code: string) => cities.find(c => c.code === code)?.name;
type Mode = 'train' | 'flight';
type Offers = Partial<Record<Mode | 'trainBanner' | 'flightBanner', Offer>>;

export default function TrainVsFlight({ contextual, offers }: { contextual: boolean; offers?: Offers }) {
  const [index, choose] = useState(0);
  const [reverse, flip] = useState(false);
  const [style, set] = useState<TravelStyle>('solo_light');
  const pair = pairs[index];
  const [edits, setEdits] = useState(blankTimes);
  useEffect(() => {
    function selectLeg() {
      const id = new URLSearchParams(window.location.hash.slice(1)).get('leg');
      const next = pairs.findIndex(p => p.id === id);
      if (next < 0) return;
      choose(next);
      flip(false);
      setEdits(blankTimes);
    }
    selectLeg();
    window.addEventListener('hashchange', selectLeg);
    return () => window.removeEventListener('hashchange', selectLeg);
  }, []);
  const { defaults, result: r } = compareTransfers(index, reverse, style, edits);
  const showHelp = contextual && __INQUIRIES_OPEN__ && style === 'family_luggage';
  const flying = r?.verdict === 'TAKE_FLIGHT' && r.flight.available;
  const other: Mode = flying ? 'train' : 'flight';
  const primary = !showHelp ? (flying ? offers?.flightBanner : offers?.trainBanner) : undefined;
  const secondary = !showHelp && r?.[other].available ? offers?.[other] : undefined;
  const edited = Object.values(edits).some(value => value !== '');
  return <section className="tool">
    <h2>Train or flight, door to door?</h2>
    <div className="fields">
      <label>Route ({pairs.length} pairs)
        <select value={index} onChange={e => { choose(Number(e.target.value)); setEdits(blankTimes); if (window.location.hash.startsWith('#leg=')) history.replaceState(null, '', window.location.pathname); }}>
          {pairs.map((p, k) => <option key={p.id} value={k}>{name(p.from)} ↔ {name(p.to)}</option>)}
        </select>
      </label>
      <label>Travel style
        <select value={style} onChange={e => set(e.target.value as TravelStyle)}>
          <option value="solo_light">Traveling light</option>
          <option value="family_luggage">Family with large luggage</option>
          <option value="business_fast">Fast business trip</option>
        </select>
      </label>
    </div>
    <label>
      <input type="checkbox" checked={reverse} onChange={e => {
        flip(e.target.checked);
        setEdits({railOut:edits.railIn, railIn:edits.railOut, airOut:edits.airIn, airIn:edits.airOut});
      }} />
      Reverse direction</label>
    <details>
      <summary>Adjust hotel transfers {edited && '· edited'}</summary>
      <p className="fine">Enter one-way minutes from 0 to 600. A blank uses the city estimate shown. Reversing a route swaps the transfers. A different city pair clears them.</p>
      <div className="fields">
        {(Object.keys(transferLabels) as TransferKey[]).map(key =>
          (pair.hasDirectFlight || key.startsWith('rail')) && <label key={key}>
            {transferLabels[key]} (min)
            <input type="text" inputMode="numeric" maxLength={4} placeholder={String(defaults[key])}
              value={edits[key]} onChange={e=>setEdits({...edits,[key]:e.target.value})}/>
          </label>)}
      </div>
      <button className="choice" type="button" onClick={()=>setEdits(blankTimes)}>Restore city estimates</button>
    </details>
    {!r ? <p role="alert">Enter whole minutes from 0 to 600 or leave the transfer blank.</p> :
    <div className="result" aria-live="polite">
      <p>{r.fromCityName} → {r.toCityName}</p>
      <h3>
        {{
          TAKE_TRAIN: 'Rail has the edge',
          TAKE_FLIGHT: 'Consider flying',
          TOSS_UP: 'Compare both schedules'
        }[r.verdict]}
      </h3>
      {([r.train, r.flight]).map(({ available, doorToDoorMins: m, segments: s }, k) => <p key={k}>
        <strong>{k ? 'Flight' : 'Train'} · </strong>
        {available
          ?
          <>{Math.floor(m / 60)} h {m % 60} min<br /><small>To terminal {s.toHubMins} + boarding {s.preBoardMins} + travel {s.inTransitMins} + exit {s.exitHubMins} + final transfer {s.fromHubMins} min</small></>
          : 'No nonstop flight in this model.'}
      </p>)}
      {r.flight.available && <p>{r.flight.doorToDoorMins === r.train.doorToDoorMins
        ? 'Same estimated travel time.'
        : (r.flight.doorToDoorMins > r.train.doorToDoorMins ? 'Rail' : 'Flying') + ' saves ' +
          Math.abs(r.flight.doorToDoorMins-r.train.doorToDoorMins) + ' minutes in this model.'}</p>}
      <p className="fine">{edited ? 'Includes your transfers.' : 'Based on city centers.'} We favor rail when flying saves at most 30 minutes. Boarding allowances are planning estimates. Follow your carrier’s deadlines.</p>
      {(primary || secondary) && <>
        <p className="fine">We may earn a commission on Trip.com bookings.</p>
        {primary && <PartnerBanner offer={primary}
          brand="Trip.com" photo={flying ? 'daxing' : 'crh'}
          title={r.fromCityName + ' to ' + r.toCityName}
          detail={flying ? 'Enter both cities and your date. Check the airport and baggage allowance before you pay.'
            : 'Enter both cities and your date. Check the station names and seat class before you pay.'}
          action={flying ? 'Check flights' : 'Check trains'}
          {...primary.creative}
          {...(primary.creative && {title: primary.creative.title.replaceAll('{from}',r.fromCityName).replaceAll('{to}',r.toCityName)})} />}
      </>}
      <div className="fare-links">
        {secondary && (
          <a href={secondary.href} rel={secondary.rel} data-affiliate-subid={secondary.subid}>
            {flying ? 'Check trains' : 'Check flights'} ↗
          </a>
        )}
        <a href="https://www.12306.cn/en/">Book direct with 12306 ↗</a>
      </div>
    </div>}
    {showHelp && <LocalHelp reason="Need space for the family and bags?" />}
  </section>;
}
