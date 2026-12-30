import { useState } from 'react';
import { calculateChinaPaymentFee, type CardNetwork } from '../lib/tools/payment-esim';
import { CardChoice } from './ToolFields';

export default function PaymentFeeCalculator() {
  const [amount, setAmount] = useState('300');
  const [fx, setFx] = useState('0');
  const [card, setCard] = useState<CardNetwork>('visa_mc');
  const r = calculateChinaPaymentFee({ amountRmb: Number(amount), issuerFxFeePct: Number(fx), cardNetwork: card });
  return <section className="tool">
    <h2>What would the 3% fee cost?</h2>
    <div className="fields">
      <label>Bill in yuan
        <input
          type="number"
          min="0.01"
          step="0.01"
          value={amount}
          onChange={e => setAmount(e.target.value)}
        />
      </label>
      <CardChoice value={card} change={setCard} />
      {card !== 'unionpay_local' &&
        <label>Issuer FX fee (%)
          <input
            type="number"
            min="0"
            max="100"
            step="0.01"
            value={fx}
            onChange={e => setFx(e.target.value)}
          />
        </label>}
    </div>
    <div className="result" aria-live="polite">
      {Number(amount) >= 0.01 && Number(amount) <= 1e9 &&
        (card === 'unionpay_local' || (fx !== '' && Number(fx) >= 0 && Number(fx) <= 100))
        ? <><h3>¥{r.totalPaidRmb.toFixed(2)} total</h3>
          <p>Platform fee ¥{r.platformFeeRmb.toFixed(2)} · Issuer fee ¥{r.issuerFxFeeRmb.toFixed(2)}</p>
          {r.triggers3PctFee
            ? <p>If the merchant allows {r.recommendedSplits} payments of ¥200 or less, the modeled platform saving is ¥{r.splitSavingsRmb.toFixed(2)}. Keep the original total and check each receipt.</p>
            : <p>No platform fee in this model. A split would save nothing.</p>}</>
        : <p>Enter a positive bill and a valid fee percentage.</p>}
    </div>
  </section>;
}
