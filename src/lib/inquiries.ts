export type PartyType = 'solo' | 'couple' | 'family' | 'group' | 'unsure';
export type ServiceScope = 'full_custom' | 'private_driver_guide' | 'route_check';
export type BudgetTierPerPersonDay = 'under_150' | 'mid_150_350' | 'luxury_350_plus' | 'unsure';
export type RoutingBucket = 'diy_self_serve_guide' | 'qualified_agency_lead';

export interface CustomInquiryInput {
  fullName: string;
  email: string;
  tripVision: string;
  consentCrossBorder: boolean;            // Required explicit GDPR/PIPL consent
  partyType?: PartyType;
  serviceScope?: ServiceScope;
  budgetTierPerPersonDay?: BudgetTierPerPersonDay;
  travelTimeframe?: string;
  travelerCount?: number;
  estimatedDays?: number;
  sourcePage?: string;
}

export interface NormalizedInquiry {
  fullName: string;
  email: string;
  tripVision: string;
  partyType: PartyType;
  serviceScope: ServiceScope;
  budgetTierPerPersonDay: BudgetTierPerPersonDay;
  travelTimeframe: string | null;
  travelerCount: number | null;
  estimatedDays: number | null;
  estimatedTotalUsd: number | null;
  sourcePage: string | null;
  consentCrossBorder: true;
  consentTimestamp: string;
  expiresAt: string;                      // 12-month PII retention policy
  routingBucket: RoutingBucket;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const BUDGET_MIDPOINT_USD: Record<BudgetTierPerPersonDay, number | null> = {
  under_150: 120,
  mid_150_350: 250,
  luxury_350_plus: 450,
  unsure: null,
};

const DEFAULT_PARTY_SIZE: Record<PartyType, number> = {
  solo: 1,
  couple: 2,
  family: 4,
  group: 5,
  unsure: 2,
};

export function validateAndClassifyInquiry(
  input: CustomInquiryInput,
  now = new Date()
): { ok: true; data: NormalizedInquiry } | { ok: false; error: string } {
  const fullName = (input.fullName ?? '').trim().slice(0, 100);
  const email = (input.email ?? '').trim().toLowerCase().slice(0, 160);
  const tripVision = (input.tripVision ?? '').trim().slice(0, 1500);

  if (fullName.length < 2) return { ok: false, error: 'Please enter your name.' };
  if (!EMAIL_RE.test(email)) return { ok: false, error: 'Please enter a valid email address.' };
  if (tripVision.length < 10) {
    return {
      ok: false,
      error: 'Please share a brief note about your route, dates, or goals (at least 10 characters).',
    };
  }
  if (input.consentCrossBorder !== true) {
    return {
      ok: false,
      error:
        'Please confirm consent to share your anonymized trip details with 1-2 vetted China-based travel specialists.',
    };
  }

  const partyType: PartyType = input.partyType ?? 'unsure';
  const serviceScope: ServiceScope = input.serviceScope ?? 'full_custom';
  const budgetTier: BudgetTierPerPersonDay = input.budgetTierPerPersonDay ?? 'unsure';

  const travelerCount =
    typeof input.travelerCount === 'number' && input.travelerCount >= 1 && input.travelerCount <= 50
      ? Math.round(input.travelerCount)
      : null;

  const estimatedDays =
    typeof input.estimatedDays === 'number' && input.estimatedDays >= 1 && input.estimatedDays <= 90
      ? Math.round(input.estimatedDays)
      : null;

  const effectivePeople = travelerCount ?? DEFAULT_PARTY_SIZE[partyType];
  const midpoint = BUDGET_MIDPOINT_USD[budgetTier];
  const estimatedTotalUsd =
    midpoint !== null && estimatedDays !== null
      ? Math.round(midpoint * effectivePeople * estimatedDays)
      : null;

  // v2.5 Fixed Qualification Rule:
  // Any group >= 3 travelers, family/group party type, estimated total >= $2,500, or mid/luxury/unsure tier
  // is ALWAYS a qualified agency lead (prevents misclassifying a 4-person $120/pp/day family trip as low-value DIY).
  const isSmallLowBudgetDiy =
    budgetTier === 'under_150' &&
    effectivePeople <= 2 &&
    partyType !== 'family' &&
    partyType !== 'group' &&
    (estimatedTotalUsd === null || estimatedTotalUsd < 2500);

  const routingBucket: RoutingBucket = isSmallLowBudgetDiy
    ? 'diy_self_serve_guide'
    : 'qualified_agency_lead';

  const consentTimestamp = now.toISOString();
  const expiresDate = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);
  const expiresAt = expiresDate.toISOString();

  return {
    ok: true,
    data: {
      fullName,
      email,
      tripVision,
      partyType,
      serviceScope,
      budgetTierPerPersonDay: budgetTier,
      travelTimeframe: input.travelTimeframe?.trim().slice(0, 80) || null,
      travelerCount,
      estimatedDays,
      estimatedTotalUsd,
      sourcePage: input.sourcePage?.trim().slice(0, 120) || null,
      consentCrossBorder: true,
      consentTimestamp,
      expiresAt,
      routingBucket,
    },
  };
}

const PARTY_CN: Record<PartyType, string> = {
  solo: '单人行',
  couple: '双人/情侣',
  family: '亲子/家庭',
  group: '亲友小团',
  unsure: '待确认客群',
};

const SCOPE_CN: Record<ServiceScope, string> = {
  full_custom: '全包私人定制',
  private_driver_guide: '仅需包车+英文司导',
  route_check: '路线规划+关键节点衔接',
};

const BUDGET_CN: Record<BudgetTierPerPersonDay, string> = {
  under_150: '<$150/人/天',
  mid_150_350: '$150-$350/人/天',
  luxury_350_plus: '$350+/人/天（高净值）',
  unsure: '预算待沟通',
};

/**
 * Generates an anonymized Chinese dispatch brief for vetted local partner(s).
 * Strips customer name & email to prevent spam and bypass.
 */
export function buildAnonymizedGroupDispatchCard(inquiryId: number, data: NormalizedInquiry): string {
  const countLabel = data.travelerCount ? `${data.travelerCount}人` : '人数待定';
  const daysLabel = data.estimatedDays ? `${data.estimatedDays}天` : '天数待定';
  const timeLabel = data.travelTimeframe || '出行日期待定';
  const totalLabel = data.estimatedTotalUsd ? `（预估总预算约 $${data.estimatedTotalUsd.toLocaleString()}）` : '';

  return [
    `【欧美英文询单 #${inquiryId}｜${PARTY_CN[data.partyType]}·${countLabel}·${daysLabel}】`,
    `• 出行时间：${timeLabel}`,
    `• 需求类型：${SCOPE_CN[data.serviceScope]}`,
    `• 预算口径：${BUDGET_CN[data.budgetTierPerPersonDay]}${totalLabel}`,
    `• 客人需求摘要：${data.tripVision.replace(/\s+/g, ' ').slice(0, 320)}`,
    `• 24h SLA 要求：请优先由固定合作英文定制师在 24 小时内出首轮英文方案，经站长中转邮箱对接，严禁私自联系或群发。`,
  ].join('\n');
}
