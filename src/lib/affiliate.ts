export type AffiliatePartner = 'trip' | 'viator' | 'gyg' | 'airalo' | 'travelpayouts';

export interface AffiliateLinkOptions {
  partner: AffiliatePartner;
  targetUrl: string;
  subid: string;
}

/**
 * NOTE ON EMAIL COMPLIANCE:
 * Several affiliate networks restrict placing raw affiliate tracking links inside emails.
 * For DIY inquiry auto-replies, link back to our on-site guides (/guides/china-esim-vpn/, etc.)
 * rather than emailing raw affiliate links directly unless verified with each partner's ToS.
 */
const AFFILIATE_ENV = {
  tripAllianceId: 'REPLACE_TRIP_ALLIANCE_ID',
  tripSid: 'REPLACE_TRIP_SID',
  viatorPid: 'REPLACE_VIATOR_PID',
  viatorMcid: '42383',
  gygPartnerId: 'REPLACE_GYG_PARTNER_ID',
  airaloRef: 'REPLACE_AIRALO_REF',
};

export function buildAffiliateUrl({ partner, targetUrl, subid }: AffiliateLinkOptions): string {
  const cleanSubid = subid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  const url = new URL(targetUrl);

  switch (partner) {
    case 'trip':
      url.searchParams.set('Allianceid', AFFILIATE_ENV.tripAllianceId);
      url.searchParams.set('SID', AFFILIATE_ENV.tripSid);
      url.searchParams.set('trip_sub1', cleanSubid);
      return url.toString();

    case 'viator':
      url.searchParams.set('pid', AFFILIATE_ENV.viatorPid);
      url.searchParams.set('mcid', AFFILIATE_ENV.viatorMcid);
      url.searchParams.set('medium', 'link');
      url.searchParams.set('campaign', cleanSubid);
      return url.toString();

    case 'gyg':
      url.searchParams.set('partner_id', AFFILIATE_ENV.gygPartnerId);
      url.searchParams.set('utm_medium', 'online_publisher');
      url.searchParams.set('cmp', cleanSubid);
      return url.toString();

    case 'airalo':
    case 'travelpayouts':
      url.searchParams.set('sub_id', cleanSubid);
      return url.toString();
  }
}

export const AFFILIATE_REL = 'sponsored noopener noreferrer';

export const GYG_MOBILE_HINT =
  'Tip: Complete booking in your mobile browser rather than the GYG app to keep your comparison session intact.';
