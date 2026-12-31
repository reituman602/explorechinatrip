import { useState } from 'react';
import { calculateChinaPaymentFee, type CardNetwork } from '../lib/tools/payment-esim';
import { CardChoice } from './ToolFields';

const yuan = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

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
          inputMode="decimal"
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
            inputMode="decimal"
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
        ? <><h3>¥{yuan.format(r.totalPaidRmb)} total</h3>
          <p>Platform fee ¥{yuan.format(r.platformFeeRmb)} · Issuer fee ¥{yuan.format(r.issuerFxFeeRmb)}</p>
          <p className="fine">Estimate only. Check the fee at checkout and your wallet and bank limits per transaction and per day.</p>
          {r.triggers3PctFee && r.recommendedSplits > 3
            ? <p>For a large bill, ask which payment methods the merchant accepts. Do not rely on repeated small payments.</p>
            : r.triggers3PctFee
            ? <p>If the merchant allows {r.recommendedSplits} payments of ¥200 or less, the modeled platform saving is ¥{yuan.format(r.splitSavingsRmb)}. Keep the original total and check each receipt.</p>
            : <p>No platform fee in this model. A split would save nothing.</p>}</>
        : <p>Enter a positive bill and a valid fee percentage.</p>}
    </div>
  </section>;
}
