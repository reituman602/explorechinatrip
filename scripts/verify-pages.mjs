// Run after npm run build. Use the local Pages runtime without production credentials.
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createServer } from 'node:net';

import { indexingEnabled } from './seo.mjs';
import { loadFeatures } from './features.mjs';
const { inquiriesOpen, settings } = loadFeatures();
const host = '127.0.0.1';
const probe = createServer();
await new Promise((done, reject) => probe.once('error', reject).listen(0, host, done));
const { port } = probe.address();
await new Promise(done => probe.close(done));
const origin = 'http://' + host + ':' + port;
const child = spawn(process.execPath, [
  'node_modules/wrangler/wrangler-dist/cli.js', 'pages', 'dev', './dist',
  '--port', String(port), '--ip', host,
], {
  windowsHide: true,
  env: {
    ...process.env,
    WRANGLER_REGISTRY_PATH: resolve('.wrangler/pages-check-registry'),
    XDG_CONFIG_HOME: resolve('.wrangler/xdg'),
    WRANGLER_LOG_PATH: resolve('.wrangler/pages-check.log'),
    WRANGLER_SEND_METRICS: 'false',
  },
  stdio: ['ignore', 'ignore', 'pipe'],
});
let errors = '';
child.stderr.on('data', chunk => { errors = (errors + chunk).slice(-2000); });
try {
  let ready = false;
  for (let i = 0; i < 40 && child.exitCode === null; i++) {
    await wait(650);
    try {
      const home = await fetch(origin, { signal: AbortSignal.timeout(2000) });
      if (home.ok && (await home.text()).includes('Explore China Trip')) {
        ready = true;
        break;
      }
    } catch { /* Local worker still starting. */ }
  }
  assert.ok(ready, 'Pages preview failed to start. ' + errors);
  for (const asset of ['/photos/shanghai.webp', '/og/home.png']) {
    const response = await fetch(origin + asset, { method: 'HEAD' });
    assert.equal(response.status, 200, asset);
    assert.match(response.headers.get('content-type') ?? '', /^image\//, asset);
    assert.equal(response.headers.get('cache-control'), 'public, max-age=604800, stale-while-revalidate=86400', asset);
  }
  for (const line of readFileSync('dist/_redirects','utf8').trim().split('\n').filter(Boolean)) {
    const [source,destination]=line.split(' ');
    const r=await fetch(origin+source,{redirect:'manual'});
    assert.equal(r.status,302,source);
    assert.equal(r.headers.get('location'),destination,source);
  }
  const sitemap = readFileSync('dist/sitemap-0.xml', 'utf8');
  const urls = Array.from(sitemap.matchAll(/<loc>(.+?)<\/loc>/g), m => new URL(m[1]));
  const count=readdirSync('dist',{recursive:true}).filter(f=>f.endsWith('index.html')).length;
  assert.equal(urls.length, inquiriesOpen ? count : count-1);
  if (!inquiriesOpen) {
    const closed=await fetch(origin+'/plan-your-trip/');
    assert.equal(closed.status,200);
    assert.match(await closed.text(),/noindex/);
  }
  for (const url of urls) {
    const res = await fetch(origin + url.pathname, {redirect:'manual'});
    assert.equal(res.status, 200, url.pathname);
    assert.equal(res.headers.get('x-content-type-options'),'nosniff',url.pathname);
    if (!indexingEnabled(settings)) assert.match(res.headers.get('x-robots-tag') || '',/noindex/i,url.pathname);
    assert.ok((await res.text()).includes('rel="canonical" href="' + url.href + '"'), url.pathname);
  }
  for (const path of ['/missing-page/', '/guides/missing-guide/', '/tools/']) {
    const res = await fetch(origin + path, {redirect:'manual'});
    assert.equal(res.status, 404, path);
    assert.match(await res.text(), /Error 404/);
  }
  for (const path of ['/api/inquiries', '/api/inquiries/']) {
    const res = await fetch(origin + path, {
      method:'POST', body:'{}', headers:{'content-type':'application/json'},
    });
    assert.equal(res.status, inquiriesOpen ? 400 : 503);
    assert.ok((await res.json()).error);
    assert.equal((await fetch(origin + path)).status, 405);
  }
  console.log('Local Pages verified '+count+' HTTP 200 pages, 3 custom HTTP 404 responses and inquiry API checks.');
} finally {
  child.kill();
}
