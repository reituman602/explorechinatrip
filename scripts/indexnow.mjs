// First release only. Preview locally unless submission is explicitly requested.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const host = 'explorechinatrip.com';
const origin = 'https://' + host;
const files = readdirSync('dist').filter(name => /^[0-9a-f]{32}\.txt$/.test(name));
assert.equal(files.length, 1, 'Expected one public IndexNow verification file');
const key = readFileSync('dist/' + files[0], 'utf8').trim();
assert.equal(key + '.txt', files[0]);
const keyLocation = origin + '/' + files[0];
const sitemap = readFileSync('dist/sitemap-0.xml', 'utf8');
const urlList = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
assert.ok(urlList.length && urlList.length === new Set(urlList).size);
function verifyPage(url, html) {
  assert.ok(html.includes('rel="canonical" href="' + url + '"'), url);
  assert.doesNotMatch(html, /<meta[^>]+noindex/i, url);
}
for (const url of urlList) {
  const parsed = new URL(url);
  assert.ok(parsed.origin === origin && url === origin + parsed.pathname);
  assert.match(parsed.pathname, /^\/(?:[a-z0-9-]+\/)*$/);
  verifyPage(url, readFileSync('dist' + parsed.pathname + 'index.html', 'utf8'));
}
console.log('IndexNow preview:', urlList.length, 'canonical URLs on', host);

async function getLive(url) {
  const response = await fetch(url, {redirect: 'error', signal: AbortSignal.timeout(15000)});
  assert.equal(response.status, 200, url);
  assert.doesNotMatch(response.headers.get('x-robots-tag') ?? '', /noindex/i);
  return response.text();
}

if (process.argv.length === 3 && process.argv[2] === '--submit') {
  assert.equal((await getLive(keyLocation)).trim(), key, 'Check the public IndexNow file');
  assert.equal((await getLive(origin + '/sitemap-0.xml')).trim(), sitemap.trim(), 'Live sitemap differs');
  for (const url of urlList) verifyPage(url, await getLive(url));
  const response = await fetch('https://www.bing.com/indexnow', {
    method: 'POST', headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({host, key, keyLocation, urlList}),
    redirect: 'error', signal: AbortSignal.timeout(15000),
  });
  assert.ok([200, 202].includes(response.status), 'Bing HTTP ' + response.status);
  console.log('IndexNow HTTP', response.status, 'submitted. Indexing is not guaranteed.');
} else {
  console.log('No notification sent.');
}
