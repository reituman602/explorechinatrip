import { describe, expect, it } from 'vitest';
import { calculateChinaPaymentFee, evaluateArrivalReadiness } from './payment-esim';

describe('China Payment 3% Split-Fee & eSIM Readiness Checker', () => {
  it('1. waives the 3% platform fee at exactly 200 RMB', () => {
    const res = calculateChinaPaymentFee({ amountRmb: 200, issuerFxFeePct: 0 });
    expect(res.triggers3PctFee).toBe(false);
    expect(res.platformFeeRmb).toBe(0);
    expect(res.recommendedSplits).toBe(1);
  });

  it('2. charges 3% on the FULL amount (not just the excess) at 201 RMB', () => {
    const res = calculateChinaPaymentFee({ amountRmb: 201, issuerFxFeePct: 0 });
    expect(res.triggers3PctFee).toBe(true);
    expect(res.platformFeeRmb).toBeCloseTo(6.03, 2);
    expect(res.recommendedSplits).toBe(2);
    expect(res.splitSavingsRmb).toBeCloseTo(6.03, 2);
  });

  it('3. compounds issuer foreign transaction fee on top of platform fee', () => {
    const res = calculateChinaPaymentFee({ amountRmb: 1000, issuerFxFeePct: 3 });
    expect(res.platformFeeRmb).toBe(30);
    expect(res.issuerFxFeeRmb).toBeCloseTo(30.9, 2);
    expect(res.totalPaidRmb).toBeCloseTo(1060.9, 2);
  });

  it('4. flags large bills (>600 RMB) as impractical for splitting', () => {
    const res = calculateChinaPaymentFee({ amountRmb: 1200 });
    expect(res.recommendedSplits).toBe(6);
    expect(res.splitFeasibleNote).toContain('rarely allow >3 splits');
  });

  it('5. recommends eSIM without cellular VPN for unlocked US eSIM-only iPhone', () => {
    const res = evaluateArrivalReadiness({
      phoneProfileId: 'IPHONE_US_ESIM_ONLY',
      isCarrierUnlocked: true,
      needsWesternApps: true,
      usesHotelWifiHeavy: false,
      cardNetwork: 'visa_mc',
    });
    expect(res.connectivityVerdict).toBe('ESIM_RECOMMENDED');
    expect(res.needsVpnOnCellular).toBe(false);
    expect(res.recommendedOffers).toContain('airalo_esim');
  });

  it('6. blocks eSIM recommendation and warns loudly if phone is carrier-locked', () => {
    const res = evaluateArrivalReadiness({
      phoneProfileId: 'IPHONE_US_ESIM_ONLY',
      isCarrierUnlocked: false,
      needsWesternApps: true,
      usesHotelWifiHeavy: true,
      cardNetwork: 'visa_mc',
    });
    expect(res.connectivityVerdict).toBe('UNLOCK_REQUIRED_FIRST');
    expect(res.warnings[0]).toContain('Carrier-locked');
  });

  it('7. flags China/HK hardware iPhone as physical SIM + VPN needed', () => {
    const res = evaluateArrivalReadiness({
      phoneProfileId: 'IPHONE_CN_HK_NO_ESIM',
      isCarrierUnlocked: true,
      needsWesternApps: true,
      usesHotelWifiHeavy: true,
      cardNetwork: 'amex',
    });
    expect(res.connectivityVerdict).toBe('PHYSICAL_SIM_PLUS_VPN');
    expect(res.needsVpnOnCellular).toBe(true);
    expect(res.warnings.some((w) => w.includes('Amex'))).toBe(true);
  });
});
