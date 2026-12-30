import registry from './placements.json';
import {partnerUrl, goPath} from './partner-url.mjs';
import type {Offer, Creative} from '../components/PartnerBanner';

export type AffiliatePartner = 'trip' | 'viator' | 'gyg' | 'airalo' | 'klook' | 'travelpayouts';
export const AFFILIATE_REL = 'sponsored noopener noreferrer';
type Item = {path:string;partner:string;target:string;enabled:boolean;go:boolean;banner?:Creative};

export function buildAffiliateUrl(partner:AffiliatePartner, subid:string, path:string): Offer | undefined {
  const item:Item=registry[subid as keyof typeof registry];
  if(!item || item.partner!==partner || item.path!==path) throw Error('Unexpected placement '+subid+' at '+path);
  if(!item.enabled || !__PARTNERS__[partner]) return;
  const direct=partnerUrl(item,subid,import.meta.env);
  return {href:item.go?goPath(subid):direct, subid, rel:AFFILIATE_REL, creative:item.banner};
}
