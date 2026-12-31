import { useState } from 'react';
import { amounts, priceQuote, type Quote } from '../lib/tools/quote';

const blank: Quote = { group: '', each: '', extras: '' };
const labels = { group: 'Fixed price for the group', each: 'Price per person', extras: 'Other costs for the whole group' };
const money = (cents: number) => (cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function QuoteComparison() {
  const [people, setPeople] = useState('2');
  const [currency, setCurrency] = useState('CNY');
  const [quotes, setQuotes] = useState([blank, blank]);
  const [a, b] = quotes.map(q => priceQuote(people, q));
  const difference = a && b ? a.total - b.total : null;

  return <section className="tool quote-tool" id="compare-quotes">
    <h2>Compare two quotes for the same day</h2>
    <p>Use the same date, hours and currency for both. Enter a bundled price once. Type 0 for included or unused items and leave unknown costs blank.</p>
    <div className="fields">
      <label>Travelers
        <input type="number" inputMode="numeric" min="1" max="999" step="1" value={people} onChange={e => setPeople(e.target.value)} />
      </label>
      <label>Currency · no conversion
        <select value={currency} onChange={e => setCurrency(e.target.value)}>
          {['CNY','USD','EUR','GBP','CAD','AUD','SGD','HKD'].map(code => <option key={code}>{code}</option>)}
        </select>
      </label>
    </div>
    <div className="fields">
      {quotes.map((quote, i) => <fieldset key={i}>
        <legend>Quote {i === 0 ? 'A' : 'B'}</legend>
        {amounts.map(key => <label key={key}>{labels[key]}
          <input type="text" autoComplete="off" inputMode="decimal" value={quote[key]} placeholder="Unknown"
            aria-invalid={quote[key] !== '' && !/^\d{1,9}(\.\d{1,2})?$/.test(quote[key].trim())}
            onChange={e => setQuotes(quotes.map((q,j) => i === j ? {...q, [key]: e.target.value} : q))} />
        </label>)}
      </fieldset>)}
    </div>
    <small>Add parking, tolls and extra tickets under other costs. Use a decimal point and up to two decimal places.</small>
    <div className="result" aria-live="polite" aria-atomic="true">
      {!/^[1-9]\d{0,2}$/.test(people) ? <strong>Enter a whole group size from 1 to 999.</strong> : <>
        {[a,b].map((r,i) => <p key={i}><strong>{i === 0 ? 'A' : 'B'} · </strong>
          {r ? <>{currency} {money(r.total)} total · {money(r.average)} each</> :
            amounts.every(key => quotes[i][key] === '') ? 'Enter a quote above.' : 'Check missing or invalid amounts.'}
        </p>)}
        {difference !== null && <strong>{difference === 0 ? 'Same total for this group.' :
          'Quote ' + (difference < 0 ? 'A' : 'B') + ' costs ' + currency + ' ' + money(Math.abs(difference)) + ' less for the group.'}</strong>}
      </>}
    </div>
    <div className="actions">
      <button className="btn" type="button" onClick={() => setQuotes([blank, blank])}>Clear both quotes</button>
    </div>
    <small>Amounts stay on this page. Confirm new rates if the group size changes.</small>
  </section>;
}
