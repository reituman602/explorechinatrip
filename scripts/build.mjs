import {finishSeo} from './seo.mjs';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import sharp from 'sharp';

const result = spawnSync(process.execPath, ['node_modules/astro/astro.js', 'build'], {
  stdio: 'inherit',
  env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' },
});
if (result.status !== 0) process.exit(result.status ?? 1);

const read = file => readFileSync('dist/' + file, 'utf8');
const escapeXml = text =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

// Use real photography (Shanghai skyline) with a crisp editorial overlay for social cards.
const mark = await sharp('public/mark.svg').resize(42,42).png().toBuffer();
const covers = {
  'chengdu-trip-planner':'chengdu', 'chongqing-trip-planner':'chongqing',
  'zhangjiajie-trip-planner':'zhangjiajie', 'chengdu-chongqing-zhangjiajie':'chongqing',
  'mutianyu-great-wall-tour-cost':'beijing', 'hainan-visa-free-guangzhou-transit':'sanya',
  'china-high-speed-trains-12306-vs-trip':'crh', 'china-hotels-for-foreigners':'peace',
  '240-hour-transit-without-visa':'daxing', 'us-citizens-china':'capital',
  'china-visa-free-countries':'gate', 'china-7-day-itinerary':'xian',
  'china-14-day-itinerary':'guilin', 'first-time-china-10-day-itinerary':'beijing',
  'essential-china-apps-and-tickets':'pit', 'china-payment-apps':'store',
  'china-esim-vpn':'chongqing', 'china-trip-date-planner':'guilin',
  itineraries:'xian', guides:'chengdu', visa:'daxing', compare:'beijing'
};
const backgrounds = new Map();
async function cover(slug, custom) {
  const photo = custom || covers[slug] || 'shanghai';
  if (!backgrounds.has(photo)) backgrounds.set(photo, await sharp('public/photos/'+photo+'.webp')
  .resize(1200, 630, { fit: 'cover', position: 'centre' })
  .png()
  .toBuffer());
  return backgrounds.get(photo);
}

mkdirSync('dist/og', { recursive: true });
const generated = new Set();
for (const file of readdirSync('dist', { recursive: true }).filter(name => name.endsWith('.html'))) {
  const html = read(file);
  const dest = new URL(html.match(/property="og:image" content="([^"]+)"/)[1]).pathname;
  if (!/^\/og\/[a-z0-9-]+\.png$/.test(dest) || generated.has(dest)) throw Error('Invalid share image ' + dest);
  generated.add(dest);
  const rawTitle = html.match(/<title>(.*?)<\/title>/s)[1].replace(/ \| Explore China Trip$/, '')
    .replaceAll('&amp;', '&').replaceAll('&#39;', "'").replaceAll('&quot;', '"');
  const lines = [''];
  for (const word of rawTitle.split(/\s+/)) {
    if (lines.at(-1).length + word.length > 23) lines.push('');
    lines[lines.length - 1] = (lines.at(-1) + ' ' + word).trim();
  }
  const overlay = `<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="paper" x1="0" x2="1" y1="0" y2="0">
        <stop offset="0" stop-color="#f8f7f4" stop-opacity="0.98"/>
        <stop offset="0.54" stop-color="#f8f7f4" stop-opacity="0.94"/>
        <stop offset="0.88" stop-color="#f8f7f4" stop-opacity="0.18"/>
        <stop offset="1" stop-color="#141413" stop-opacity="0.1"/>
      </linearGradient>
    </defs>
    <rect width="1200" height="630" fill="url(#paper)"/>
    <text x="120" y="96" font-family="sans-serif" font-size="22" font-weight="700" fill="#141413" letter-spacing="-0.4">Explore China Trip</text>
    ${lines.map((line, i) => `<text x="64" y="${328 + (i - (lines.length - 1) / 2) * 66}" fill="#141413" font-size="54" font-family="Georgia,serif" font-weight="bold">${escapeXml(line)}</text>`).join('')}
    <line x1="64" y1="534" x2="360" y2="534" stroke="#141413" stroke-width="1"/>
    <text x="64" y="566" font-family="monospace" font-size="18" fill="#5a5953">explorechinatrip.com · edition 2027</text>
  </svg>`;
  const background = await cover(dest.slice(4,-4),html.match(/data-cover="([a-z0-9-]+)"/)?.[1]);
  await sharp(background).composite([{ input: Buffer.from(overlay) }, { input: mark, left:64, top:66 }]).png({ palette: true, effort: 3 }).toFile('dist' + dest);
}
console.log('Generated ' + generated.size + ' social cards (1200 × 630).');

import {writeFileSync} from 'node:fs';
import {loadFeatures} from './features.mjs';
import {redirects} from '../src/lib/partner-url.mjs';
const {settings,partners}=loadFeatures();
const rules=redirects(JSON.parse(readFileSync('src/lib/placements.json','utf8')),partners,settings);
writeFileSync('dist/_redirects',Array.from(rules,([src,url])=>src+' '+url+' 302').join('\n')+'\n');
console.log('Generated',rules.size,'affiliate redirects.');

await finishSeo(settings);
