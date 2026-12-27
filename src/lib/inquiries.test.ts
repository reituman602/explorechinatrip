import { describe, expect, it } from 'vitest';
import { buildAnonymizedGroupDispatchCard, validateAndClassifyInquiry } from './inquiries';

describe('Custom Trip Inquiry Validator & Compliance Router (v2.5)', () => {
  it('1. classifies 4-person family even at under_150/person/day ($4,800 total) as qualified_agency_lead', () => {
    const res = validateAndClassifyInquiry({
      fullName: 'Sarah Miller',
      email: 'sarah@example.com',
      tripVision: '10 days in Beijing, Xian, and Chengdu with two kids in April 2027.',
      consentCrossBorder: true,
      partyType: 'family',
      serviceScope: 'full_custom',
      budgetTierPerPersonDay: 'under_150',
      travelerCount: 4,
      estimatedDays: 10,
      travelTimeframe: 'April 2027',
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.estimatedTotalUsd).toBe(4800);
      expect(res.data.routingBucket).toBe('qualified_agency_lead');
    }
  });

  it('2. classifies 3+ travelers as qualified_agency_lead regardless of budget tier', () => {
    const res = validateAndClassifyInquiry({
      fullName: 'Mark Lee',
      email: 'mark@example.com',
      tripVision: 'Three friends traveling Beijing and Shanghai for 6 days.',
      consentCrossBorder: true,
      partyType: 'unsure',
      budgetTierPerPersonDay: 'under_150',
      travelerCount: 3,
      estimatedDays: 6,
    });
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.data.routingBucket).toBe('qualified_agency_lead');
  });

  it('3. routes low-budget solo short trip (<$2500 total) to diy_self_serve_guide', () => {
    const res = validateAndClassifyInquiry({
      fullName: 'Alex Chen',
      email: 'alex@example.com',
      tripVision: 'Backpacking Shanghai and Hangzhou for 5 days on a tight budget.',
      consentCrossBorder: true,
      partyType: 'solo',
      serviceScope: 'route_check',
      budgetTierPerPersonDay: 'under_150',
      travelerCount: 1,
      estimatedDays: 5,
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.estimatedTotalUsd).toBe(600);
      expect(res.data.routingBucket).toBe('diy_self_serve_guide');
    }
  });

  it('4. rejects submission when explicit GDPR/PIPL cross-border consent is false', () => {
    const res = validateAndClassifyInquiry({
      fullName: 'Emma Jones',
      email: 'emma@example.co.uk',
      tripVision: 'Planning a 12-day China trip for two adults.',
      consentCrossBorder: false,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toContain('consent');
  });

  it('5. rejects invalid email or overly short inquiry', () => {
    const badEmail = validateAndClassifyInquiry({
      fullName: 'John',
      email: 'not-an-email',
      tripVision: 'Planning a 7-day trip to China.',
      consentCrossBorder: true,
    });
    const shortMsg = validateAndClassifyInquiry({
      fullName: 'John',
      email: 'john@example.com',
      tripVision: 'Hi',
      consentCrossBorder: true,
    });
    expect(badEmail.ok).toBe(false);
    expect(shortMsg.ok).toBe(false);
  });

  it('6. strips customer PII from anonymized dispatch card and includes estimated total', () => {
    const parsed = validateAndClassifyInquiry({
      fullName: 'David Johnson',
      email: 'david.secret@example.com',
      tripVision: 'Need English private driver and guide for 8 days in Beijing and Xian.',
      consentCrossBorder: true,
      partyType: 'family',
      serviceScope: 'private_driver_guide',
      budgetTierPerPersonDay: 'mid_150_350',
      travelerCount: 4,
      estimatedDays: 8,
      travelTimeframe: 'May 2027',
    });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      const card = buildAnonymizedGroupDispatchCard(42, parsed.data);
      expect(card).toContain('#42');
      expect(card).toContain('$8,000');
      expect(card).toContain('24h SLA');
      expect(card).not.toContain('David Johnson');
      expect(card).not.toContain('david.secret@example.com');
    }
  });

  it('7. sets 12-month PII retention expiration timestamp accurately', () => {
    const fixedNow = new Date('2027-01-10T00:00:00.000Z');
    const res = validateAndClassifyInquiry(
      {
        fullName: 'Claire Dupont',
        email: 'claire@example.fr',
        tripVision: 'Two-week cultural itinerary across Beijing, Xian, and Guilin.',
        consentCrossBorder: true,
      },
      fixedNow
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.consentTimestamp).toBe('2027-01-10T00:00:00.000Z');
      expect(res.data.expiresAt).toBe('2028-01-10T00:00:00.000Z');
    }
  });
});
