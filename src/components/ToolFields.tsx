import type { CardNetwork } from '../lib/tools/payment-esim';

export function CardChoice({ value, change }: { value: CardNetwork; change: (value: CardNetwork) => void; }) {
  return <label>Payment card
    <select value={value} onChange={e => change(e.target.value as CardNetwork)}>
      <option value="visa_mc">Visa or Mastercard</option>
      <option value="amex">American Express</option>
      <option value="unionpay_local">Local UnionPay</option>
    </select>
  </label>;
}

export function LocalHelp({ reason }: { reason: string; }) {
  if (!__INQUIRIES_OPEN__) return null;
  return <aside className="callout">{reason} <a href="/plan-your-trip/">Ask a local operator about logistics →</a>
    <p className="fine">We may receive a referral fee.</p>
  </aside>;
}
