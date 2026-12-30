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
  return { settings, inquiriesOpen, partners };
}
