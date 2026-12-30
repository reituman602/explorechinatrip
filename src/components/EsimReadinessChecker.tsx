import PartnerBanner, { type Offer } from './PartnerBanner';
import { useState } from 'react';
import { evaluateArrivalReadiness, type ReadinessInput } from '../lib/tools/payment-esim';
import { phoneProfiles } from '../lib/tools/payment-esim-rules.json';
import { CardChoice } from './ToolFields';

const profiles = [
  'iPhone · eSIM only',
  'iPhone · physical SIM and eSIM',
  'iPhone · physical SIM only',
  'Android · eSIM capable',
  'Android · physical SIM only'
];
const questions = [
  ['isCarrierUnlocked', 'My carrier confirms this phone is unlocked'],
  ['needsWesternApps', 'I rely on Google, WhatsApp or similar apps'],
  ['usesHotelWifiHeavy', 'I plan to use hotel Wi-Fi often']
] as const;

export default function EsimReadinessChecker({ offer }: { offer?: Offer }) {
  const [i, set] = useState<ReadinessInput>({
    phoneProfileId: phoneProfiles[0].id,
    isCarrierUnlocked: false,
    needsWesternApps: true,
    usesHotelWifiHeavy: false,
    cardNetwork: 'visa_mc'
  });
  const r = evaluateArrivalReadiness(i);
  return <section className="tool">
    <h2>Will a travel eSIM work?</h2>
    <div className="fields">
      <label>Phone configuration
        <select value={i.phoneProfileId} onChange={e => set({ ...i, phoneProfileId: e.target.value })}>
          {phoneProfiles.map((p, k) => <option key={p.id} value={p.id}>{profiles[k]}</option>)}
        </select>
      </label>
      <CardChoice value={i.cardNetwork} change={cardNetwork => set({ ...i, cardNetwork })} />
    </div>
    {questions.map(([key, label]) => <label key={key}>
      <input type="checkbox" checked={i[key]} onChange={e => set({ ...i, [key]: e.target.checked })} />
      {label}</label>)}
    <div className="result" aria-live="polite">
      <h3>
        {{
          UNLOCK_REQUIRED_FIRST: 'Check the carrier lock first',
          ESIM_RECOMMENDED: 'Compare roaming eSIM plans',
          PHYSICAL_SIM_PLUS_VPN: 'Plan around a physical SIM'
        }[r.connectivityVerdict]}
      </h3>
      <p>
        {r.connectivityVerdict === 'UNLOCK_REQUIRED_FIRST'
          ? 'Ask for an unlock or confirm home-carrier roaming before paying for a separate plan.'
          : r.connectivityVerdict === 'ESIM_RECOMMENDED'
            ? 'Confirm the exact model and the activation date with the provider.'
            : 'Check physical SIM fit and roaming coverage.'}
      </p>
      {(r.needsVpnOnCellular || r.needsVpnOnHotelWifi) &&
        <p>Check app availability on {r.needsVpnOnCellular ? 'mobile data ' : ''}{r.needsVpnOnCellular && r.needsVpnOnHotelWifi ? 'and ' : ''}{r.needsVpnOnHotelWifi ? 'hotel Wi-Fi' : ''}. Confirm any VPN requirements and restrictions with your provider. Save offline copies.</p>}
      {i.needsWesternApps && <p>Ask which apps the plan supports. An eSIM alone cannot guarantee access.</p>}
      {i.cardNetwork === 'amex' && <p>Carry a backup card if a merchant declines Amex.</p>}
    </div>
    {offer && i.isCarrierUnlocked && r.connectivityVerdict === 'ESIM_RECOMMENDED' && <>
      <p className="fine">We may earn a commission if you buy through this link.</p>
      <PartnerBanner offer={offer} photo="chongqing" brand="Airalo" title="Data for your days in China"
        detail="Match the validity period to your trip. Check whether your plan starts at installation or on first connection."
        action="View Airalo China plans" {...offer.creative} />
    </>}
  </section>;
}
