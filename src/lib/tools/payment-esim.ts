import defaultRules from './payment-esim-rules.json';

export type CardNetwork = 'visa_mc' | 'amex' | 'unionpay_local';

export interface PaymentFeeInput {
  amountRmb: number;
  issuerFxFeePct?: number;         // e.g. 0 for no-FTF card, 3 for standard US card
  cnyPerUsd?: number;              // Display reference rate
  cardNetwork?: CardNetwork;
}

export interface PaymentFeeResult {
  amountRmb: number;
  triggers3PctFee: boolean;
  platformFeeRmb: number;
  issuerFxFeeRmb: number;
  totalFeeRmb: number;
  totalPaidRmb: number;
  totalPaidUsd: number;
  recommendedSplits: number;       // Minimum transactions of <=200 RMB to avoid 3% fee
  splitSavingsRmb: number;
  splitFeasibleNote: string;
  cardNetworkNote: string;
}

export interface ReadinessInput {
  phoneProfileId: string;
  isCarrierUnlocked: boolean;
  needsWesternApps: boolean;       // Google, WhatsApp, Instagram, Gmail
  usesHotelWifiHeavy: boolean;
  cardNetwork: CardNetwork;
}

export interface ReadinessResult {
  connectivityVerdict: 'ESIM_RECOMMENDED' | 'UNLOCK_REQUIRED_FIRST' | 'PHYSICAL_SIM_PLUS_VPN';
  needsVpnOnCellular: boolean;
  needsVpnOnHotelWifi: boolean;
  actionChecklist: string[];
  warnings: string[];
  recommendedOffers: Array<'airalo_esim' | 'trip_esim' | 'vpn_backup'>;
}

export function calculateChinaPaymentFee(
  input: PaymentFeeInput,
  rules = defaultRules
): PaymentFeeResult {
  const amountRmb = Math.max(0, Math.round(input.amountRmb * 100) / 100);
  const threshold = rules.paymentRules.freeThresholdRmb;
  const rate = rules.paymentRules.foreignCardFeeRate;
  const fxRate = Math.max(0, (input.issuerFxFeePct ?? 0) / 100);
  const cnyPerUsd = input.cnyPerUsd && input.cnyPerUsd > 0 ? input.cnyPerUsd : rules.paymentRules.defaultCnyPerUsd;

  const isUnionPayLocal = input.cardNetwork === 'unionpay_local';
  const triggers3PctFee = !isUnionPayLocal && amountRmb > threshold;
  const platformFeeRmb = triggers3PctFee ? Math.round(amountRmb * rate * 100) / 100 : 0;
  const issuerFxFeeRmb = isUnionPayLocal ? 0 : Math.round((amountRmb + platformFeeRmb) * fxRate * 100) / 100;
  const totalFeeRmb = Math.round((platformFeeRmb + issuerFxFeeRmb) * 100) / 100;
  const totalPaidRmb = Math.round((amountRmb + totalFeeRmb) * 100) / 100;
  const totalPaidUsd = Math.round((totalPaidRmb / cnyPerUsd) * 100) / 100;

  const recommendedSplits = amountRmb <= threshold ? 1 : Math.ceil(amountRmb / threshold);
  const splitSavingsRmb = triggers3PctFee ? platformFeeRmb : 0;

  let splitFeasibleNote: string;
  if (!triggers3PctFee) {
    splitFeasibleNote = isUnionPayLocal
      ? 'Local UnionPay cards are not subject to the 3% international card surcharge.'
      : `Under or equal to ¥${threshold}: Alipay & WeChat Pay waive the 3% foreign card fee automatically.`;
  } else if (recommendedSplits <= 3) {
    splitFeasibleNote = `Splitting into ${recommendedSplits} separate payments of <=¥${threshold} saves ¥${splitSavingsRmb.toFixed(2)} (works easily at restaurants/shops; usually not allowed for hotels or train tickets).`;
  } else {
    splitFeasibleNote = `Large bill (would require ${recommendedSplits} splits). Merchants rarely allow >3 splits—expect the 3% fee (¥${platformFeeRmb.toFixed(2)}) or pay hotels/trains directly on Trip.com with a no-FTF card.`;
  }

  const cardNetworkNote =
    input.cardNetwork === 'amex'
      ? 'American Express works inside Alipay/WeChat Pay for most QR payments, though Visa/Mastercard still have slightly higher acceptance on mini-programs and TenPayGo.'
      : 'Visa and Mastercard have the broadest compatibility across Alipay, WeChat Pay, and TenPayGo.';

  return {
    amountRmb,
    triggers3PctFee,
    platformFeeRmb,
    issuerFxFeeRmb,
    totalFeeRmb,
    totalPaidRmb,
    totalPaidUsd,
    recommendedSplits,
    splitSavingsRmb,
    splitFeasibleNote,
    cardNetworkNote,
  };
}

export function evaluateArrivalReadiness(
  input: ReadinessInput,
  rules = defaultRules
): ReadinessResult {
  const profile =
    rules.phoneProfiles.find((p) => p.id === input.phoneProfileId) ?? rules.phoneProfiles[0];

  const warnings: string[] = [];
  const actionChecklist: string[] = [];
  let connectivityVerdict: ReadinessResult['connectivityVerdict'] = 'ESIM_RECOMMENDED';

  if (!input.isCarrierUnlocked) {
    connectivityVerdict = 'UNLOCK_REQUIRED_FIRST';
    warnings.push(
      'Carrier-locked phones CANNOT activate third-party travel eSIMs or local Chinese SIMs. Contact your home carrier to unlock before flying or rely on your home carrier roaming pass.'
    );
  } else if (!profile.supportsEsim) {
    connectivityVerdict = 'PHYSICAL_SIM_PLUS_VPN';
    warnings.push(profile.note);
  }

  const needsVpnOnCellular = connectivityVerdict === 'PHYSICAL_SIM_PLUS_VPN' && input.needsWesternApps;
  const needsVpnOnHotelWifi = input.needsWesternApps && input.usesHotelWifiHeavy;

  if (connectivityVerdict === 'ESIM_RECOMMENDED') {
    actionChecklist.push(
      'Install and test your roaming China eSIM BEFORE boarding; overseas roaming eSIMs route traffic outside the Mainland firewall so Google, WhatsApp, and Gmail work natively on 4G/5G without a VPN.'
    );
  }
  if (needsVpnOnHotelWifi) {
    actionChecklist.push(
      'Hotel and cafe Wi-Fi in China IS behind the firewall even if you have an eSIM. Either stay on eSIM mobile data for Western apps or install a China-tested VPN before landing.'
    );
  }
  actionChecklist.push(
    'Bind your primary no-FX-fee Visa/Mastercard to BOTH Alipay and WeChat Pay (or TenPayGo) while still at home so bank 3DS SMS/app verification succeeds smoothly.'
  );
  if (input.cardNetwork === 'amex') {
    warnings.push('Bring a backup Visa or Mastercard in addition to Amex in case a specific mini-program rejects Amex.');
  }

  const recommendedOffers: ReadinessResult['recommendedOffers'] =
    connectivityVerdict === 'ESIM_RECOMMENDED'
      ? needsVpnOnHotelWifi
        ? ['airalo_esim', 'trip_esim', 'vpn_backup']
        : ['airalo_esim', 'trip_esim']
      : ['vpn_backup'];

  return {
    connectivityVerdict,
    needsVpnOnCellular,
    needsVpnOnHotelWifi,
    actionChecklist,
    warnings,
    recommendedOffers,
  };
}
