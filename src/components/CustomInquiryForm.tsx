import { toolAction } from '../lib/metrics';
import { useEffect, useRef, useState, type FormEvent } from 'react';

import photos from '../lib/photos.json';

type Turnstile = {
  render: (el: HTMLElement, options: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};
declare global { interface Window { turnstile?: Turnstile; } }

const groups = [
  [
    'partyType',
    'Travel party',
    [
      ['solo', 'Solo'],
      ['couple', 'Couple'],
      ['family', 'Family'],
      ['group', 'Friends'],
      ['unsure', 'Unsure']
    ]
  ],
  [
    'serviceScope',
    'Help needed',
    [
      ['full_custom', 'Whole trip'],
      ['private_driver_guide', 'Driver and guide'],
      ['route_check', 'Route review']
    ]
  ],
  [
    'budgetTierPerPersonDay',
    'Budget per person per day (USD)',
    [
      ['under_150', 'Under $150'],
      ['mid_150_350', '$150–350'],
      ['luxury_350_plus', '$350+'],
      ['unsure', 'Unsure']
    ]
  ]
] as const;

export default function CustomInquiryForm({ siteKey }: { siteKey: string; }) {
  const widget = useRef<HTMLDivElement>(null);
  const id = useRef<string>('');
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const configured = !!siteKey && !siteKey.startsWith('REPLACE_');
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [step, setStep] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!configured || step !== 2 || done) return;
    let active = true;
    const script = document.createElement('script');
    const fail = () => {
      setError('Verification unavailable. Reload the page and try again.');
      setToken('');
    };
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.onerror = fail;
    script.onload = () => {
      if (!active) return;
      if (!window.turnstile || !widget.current) return fail();
      id.current = window.turnstile.render(widget.current, {
        sitekey: siteKey,
        action: 'inquiry',
        size: 'flexible',
        callback: (value: string) => {
          setToken(value);
          setError('');
        },
        'expired-callback': () => setToken(''),
        'error-callback': fail
      });
    };
    document.head.appendChild(script);
    return () => {
      active = false;
      script.onload = script.onerror = null;
      script.remove();
      setToken('');
      if (id.current) window.turnstile?.remove(id.current);
    };
  }, [siteKey, step, done]);

  function go(next: number) {
    setError('');
    setStep(next);
    requestAnimationFrame(() => heading.current?.focus());
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const root = e.currentTarget;
    const controls = root.querySelectorAll(
      '[data-step="' + step + '"] :is(input,textarea,select)'
    );
    for (const field of Array.from(controls)) {
      if ((field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement ||
        field instanceof HTMLSelectElement) && !field.reportValidity()) return;
    }
    const form = new FormData(root);
    const vision = String(form.get('tripVision') ?? '').trim();
    if (step === 0 && vision.length < 10) {
      setError('Please describe what you need in at least 10 characters.');
      return;
    }
    const adults = Number(form.get('adults'));
    const children = Number(form.get('children'));
    if (step === 1 && ((children > 0 && !adults) || adults + children > 50)) {
      setError('Include at least one adult when traveling with children. Enter up to 50 people in total.');
      return;
    }
    if (step < 2) {
      go(step + 1);
      return;
    }
    if (!token || !form.has('consentCrossBorder')) return;
    const places = form.getAll('destination').join(', ');
    const interests = form.getAll('interest').join(', ');
    const preferences = [
      places && 'Places: ' + places,
      adults && 'Adults: ' + adults + ', children: ' + children,
      form.get('lodging') && 'Accommodation: ' + form.get('lodging'),
      interests && 'Interests: ' + interests,
      vision,
    ].filter(Boolean).join('\n');
    const payload = {
      fullName: form.get('fullName'),
      email: form.get('email'),
      tripVision: preferences,
      destinations: form.getAll('destination'),
      consentCrossBorder: true,
      partyType: children > 0 ? 'family' : form.get('partyType') || undefined,
      serviceScope: form.get('serviceScope') || undefined,
      budgetTierPerPersonDay: form.get('budgetTierPerPersonDay') || undefined,
      travelTimeframe: form.get('travelTimeframe') || undefined,
      travelerCount: adults + children || undefined,
      estimatedDays: Number(form.get('estimatedDays')) || undefined,
      turnstileToken: token,
    };
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/inquiries/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const data = await response.json() as { error?: string; route?: string; };
      if (!response.ok || !data.route) {
        setError(data.error || 'Unable to confirm receipt. Please try again.');
        return;
      }
      setDone(data.route);
      toolAction('inquiry_success');
    } catch {
      setError('Connection interrupted. Receipt could not be confirmed.');
    }
    finally {
      setBusy(false);
      setToken('');
      if (id.current) window.turnstile?.reset(id.current);
    }
  }
  if (done) return <section className="tool" role="status">
    <h2>Request received</h2>
    {done === 'diy_self_serve_guide'
      ? <p>Start with the <a href="/itineraries/first-time-china-10-day-itinerary/">10-day route</a> and <a href="/guides/essential-china-apps-and-tickets/">booking checklist</a>
        .</p>
      : <p>Expect an email from our team within 24 hours. We’ll review your route and let you know whether we can make an introduction. No booking has been made.</p>}
  </section>;
  const steps = ['Destinations', 'Trip details', 'Contact'];
  return <form className="tool inquiry" onSubmit={submit} noValidate method="post" action="/api/inquiries/">
    <ol className="progress-steps" aria-label="Request steps">
      {steps.map((label, index) => <li key={label} aria-current={step === index ? 'step' : undefined}>
        <span>{index + 1}</span>{label}
      </li>)}
    </ol>
    {!configured && <p role="status" className="fine">Requests are closed until verification is configured. You can preview the steps below.</p>}
    <h2 ref={heading} tabIndex={-1}>{['Where would you like to go?', 'Who is traveling?', 'How can we reach you?'][step]}</h2>
    <div hidden={step !== 0} data-step="0">
      <p>Choose any places on your list, or describe another destination below.</p>
      <div className="places">
        {Object.entries(photos).map(([id, photo]) =>
          <label key={id}>
            <img src={'/photos/' + id + '-sm.webp'} loading="lazy" width="400" height="240" alt="" />
            <span><input name="destination" type="checkbox" value={photo.city}/>{photo.city}</span>
          </label>)}
      </div>
      <label>What would you like help with? (required)
        <textarea name="tripVision" required minLength={10} maxLength={1100} rows={4}
          placeholder="For example, a day at the Great Wall with my parents and a return transfer to Beijing."/>
        <small>At least 10 characters. Leave out passport numbers and payment details.</small>
      </label>
    </div>
    <div hidden={step !== 1} data-step="1">
      <p>These details are optional. Leave the month blank if your dates are flexible.</p>
      <div className="fields">
        <label>Adults<input type="number" inputMode="numeric" name="adults" min="1" max="50" /></label>
        <label>Children<input type="number" inputMode="numeric" name="children" min="0" max="49" /></label>
        <label>Days<input type="number" inputMode="numeric" name="estimatedDays" min="1" max="90" /></label>
        <label>Travel month<input type="month" name="travelTimeframe" placeholder="YYYY-MM" /></label>
      </div>
      {groups.map(([name, title, options]) => <fieldset key={name}>
        <legend>{title}</legend>
        {options.map(([value, label]) => <label className="pill" key={value}>
          <input type="radio" name={name} value={value} />{label}
        </label>)}
      </fieldset>)}
      <label>Accommodation
        <select name="lodging" defaultValue="">
          <option value="">No preference yet</option>
          {['3-star', '4-star', '5-star', 'Boutique', 'Already booked'].map(item=><option key={item}>{item}</option>)}
        </select>
      </label>
      <fieldset>
        <legend>Interests</legend>
        {['Food', 'History', 'Nature', 'Pandas', 'Photography'].map(item =>
          <label className="pill" key={item}><input type="checkbox" name="interest" value={item}/>{item}</label>)}
      </fieldset>
    </div>
    <div hidden={step !== 2} data-step="2">
      <p className="fine">We will use this address for your request. You can go back to edit your details before sending.</p>
      <div className="fields">
        <label>Full name<input name="fullName" required minLength={2} maxLength={100} autoComplete="name" /></label>
        <label>Email<input name="email" type="email" required maxLength={160} autoComplete="email" /></label>
      </div>
      <div className="consent">
        <p id="inquiry-policies" className="fine">
          Review the <a href="/privacy-policy/#sharing" target="_blank" rel="noopener noreferrer">Privacy Policy</a> and <a href="/terms/" target="_blank" rel="noopener noreferrer">Terms</a> (open in new tabs).
        </p>
        <label className="consent">
          <input name="consentCrossBorder" type="checkbox" required aria-describedby="inquiry-policies" />
          I agree to cross-border processing of my request through Cloudflare, a private Telegram alert with only my reference, budget tier, group size and selected cities, and sharing a de-identified trip brief with 1–2 vetted China-based operators for a quote.
        </label>
      </div>
      {configured && <div ref={widget} style={{ minHeight: 65 }} />}
    </div>
    {error && <p role="alert">{error}</p>}
    <div className="actions">
      {step > 0 && <button type="button" className="choice" disabled={busy} onClick={()=>go(step-1)}>← Back</button>}
      <button type="submit" disabled={busy || (step === 2 && !token)}>
        {step < 2 ? 'Continue →' : busy ? 'Sending…' : 'Send my request'}
      </button>
      <span className="fine" aria-live="polite">Step {step+1} of 3</span>
    </div>
  </form>;
}
