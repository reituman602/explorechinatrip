import { readFileSync } from 'node:fs';
import { loadFeatures } from './features.mjs';
const { settings: env, partners, inquiriesOpen } = loadFeatures();
const placeholder = /REPLACE_|TODO_VERIFY|pending/i;
const missing = ['PUBLIC_EDITOR_NAME','PUBLIC_EDITOR_BIO'].filter(k =>
  !env[k]?.trim() || placeholder.test(env[k]));
const profile = env.PUBLIC_EDITOR_PROFILE?.trim();
if (profile) {
  const url = URL.canParse(profile) ? new URL(profile) : null;
  if (!profile.startsWith('https://') || !url || url.username || url.password || placeholder.test(profile))
    missing.push('PUBLIC_EDITOR_PROFILE (optional HTTPS public URL)');
}
if (env.PUBLIC_PLAUSIBLE_ENABLED && !['true','false'].includes(env.PUBLIC_PLAUSIBLE_ENABLED))
  missing.push('PUBLIC_PLAUSIBLE_ENABLED (true/false)');
if (env.PUBLIC_INQUIRIES_ENABLED && !['true','false'].includes(env.PUBLIC_INQUIRIES_ENABLED))
  missing.push('PUBLIC_INQUIRIES_ENABLED (true/false)');
if (env.PUBLIC_INQUIRIES_ENABLED === 'true') {
  if (!inquiriesOpen) missing.push('PUBLIC_TURNSTILE_SITE_KEY');
  const cfg = readFileSync('wrangler.toml','utf8');
  if (!/^binding *= *"DB"/m.test(cfg) || !/^database_id *= *"[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}"/im.test(cfg))
    missing.push('wrangler.toml DB binding and database_id');
  console.log('Verify D1 migration, cleanup schedule, partner approval and four runtime secrets before opening.');
}
for(const [partner,keys] of Object.entries({
  trip:['PUBLIC_TRIP_ALLIANCE_ID','PUBLIC_TRIP_SID'],viator:['PUBLIC_VIATOR_PID'],
  klook:['PUBLIC_KLOOK_MUTIANYU_URL'],airalo:['PUBLIC_AIRALO_URL'],gyg:['PUBLIC_GYG_PARTNER_ID']
})) {
  if (!partners[partner] && keys.some(k=>env[k]?.trim())) missing.push(keys.join(' + '));
}
console.log('Introductions',inquiriesOpen?'on':'off','· Active partners',Object.keys(partners).filter(k=>partners[k]).join(', ')||'none');
if(missing.length){ console.error('Missing or invalid release inputs\n'+missing.join('\n')); process.exitCode=1; }
