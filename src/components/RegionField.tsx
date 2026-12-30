import { useState } from 'react';
import regions from '../lib/twov/regions.json';
import { countries } from '../lib/twov/rules.2026-08-20.json';

const names: Record<string, string> = regions;
const aliases: Record<string, string> = {
  'UK': 'GB', 'U.K.': 'GB', 'USA': 'US', 'U.S.': 'US',
  'HONG KONG': 'HK', 'MACAU': 'MO', 'MACAO': 'MO',
};
const all = Object.keys(names).sort((a, b) => names[a] === names[b] ? 0 : names[a] < names[b] ? -1 : 1);
const eligible = all.filter(code => countries.twov57.includes(code));
const remaining = all.filter(code => !countries.twov57.includes(code));

interface Props {
  field: 'passport' | 'fromRegion' | 'toRegion';
  label: string;
  initial: string;
  change: (code: string) => void;
}

export function RegionField({ field, label, initial, change }: Props) {
  const passport = field === 'passport';
  const [text, setText] = useState(!initial ? '' : passport && !eligible.includes(initial) ? 'Other' : names[initial]);
  const other = passport && text.trim().toLowerCase() === 'other';
  const options = passport ? eligible : all;
  const list = passport ? 'passport-options' : 'region-options';

  function update(value: string) {
    setText(value);
    const search = value.trim().toUpperCase();
    const code = options.find(
      c => names[c].toUpperCase() === search || c === (aliases[search] ?? search),
    );
    change(code ?? '');
  }

  return (
    <div>
      <label>
        {label}
        <input
          type="search"
          list={list}
          value={text}
          required
          autoComplete="off"
          onFocus={event => event.currentTarget.select()}
          onChange={event => update(event.target.value)}
          placeholder="Type a country or region"
        />
      </label>
      {field !== 'toRegion' &&
        (
          <datalist id={list}>
            {options.map(code => (
              <option key={code} value={names[code]}>{code === 'GB' ? 'UK / GB' : code}</option>
            ))}
            {passport && <option value="Other" />}
          </datalist>
        )}
      {other &&
        (
          <label>
            Passport outside the transit list
            <select required value={initial} onChange={event => change(event.target.value)}>
              <option value="">Check other entry rules</option>
              {remaining.map(code => <option key={code} value={code}>{names[code]}</option>)}
            </select>
          </label>
        )}
    </div>
  );
}
