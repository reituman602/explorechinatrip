import {indexingEnabled} from './seo.mjs';
import { loadEnv } from 'vite';

export function loadFeatures() {
  const settings = loadEnv(process.env.NODE_ENV === 'development' ? 'development' : 'production', process.cwd(), 'PUBLIC_');
  const configured = key => !!settings[key]?.trim() && !/REPLACE_|TODO_VERIFY|pending/i.test(settings[key]);
  const inquiriesOpen = settings.PUBLIC_INQUIRIES_ENABLED === 'true' && configured('PUBLIC_TURNSTILE_SITE_KEY');
  const partners = {
    trip: configured('PUBLIC_TRIP_ALLIANCE_ID') && configured('PUBLIC_TRIP_SID'),
    viator: configured('PUBLIC_VIATOR_PID'),
    gyg: configured('PUBLIC_GYG_PARTNER_ID'),
    airalo: configured('PUBLIC_AIRALO_URL') && URL.canParse(settings.PUBLIC_AIRALO_URL) && settings.PUBLIC_AIRALO_URL.startsWith('https://'),
    klook: configured('PUBLIC_KLOOK_MUTIANYU_URL') && /^https:\/\/klook\.tpm\.li\/[a-zA-Z0-9_-]+$/.test(settings.PUBLIC_KLOOK_MUTIANYU_URL),
    travelpayouts: false,
  };
  const ga4Id = indexingEnabled(settings) ? settings.PUBLIC_GA4_MEASUREMENT_ID?.trim() || '' : '';
  if (ga4Id && !/^G-[A-Z0-9]+$/.test(ga4Id)) throw Error('Invalid GA4 measurement ID');
  return { settings, inquiriesOpen, partners, ga4Id };
}
