import { existsSync } from 'node:fs';
// This launcher always starts Astro's development server.
process.env.NODE_ENV = 'development';
const { dev } = await import('astro');

// Use the installed Astro dev server, without starting a D1 emulator on
// machines where the inquiry credentials haven't been configured yet.
if (!existsSync('.dev.vars')) {
  process.env.ECT_FRONTEND_PREVIEW = '1';
  console.log('Frontend preview. Inquiry delivery requires local credentials.');
}

let vite;
const server = await dev({
  server: { host: '127.0.0.1', port: 4350, open: false },
  vite: {
    plugins: [{
      name: 'local-preview-browser',
      configureServer(instance) { vite = instance; },
    }],
  },
});

const url = 'http://127.0.0.1:' + server.address.port + '/';
const checkOnly = process.argv.includes('--check');
try {
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(20000) });
  const page = await response.text();
  if (!response.ok || !/<title>[^<]*Explore China Trip<\/title>/.test(page)) {
    throw new Error('Homepage check failed at ' + url + ' (HTTP ' + response.status + ')');
  }
  console.log('Explore China Trip ready at ' + url);
  if (!checkOnly) {
    console.log('Keep this window open. Press Ctrl+C to stop.');
    if (!process.argv.includes('--no-open')) vite.openBrowser();
  }
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  if (checkOnly || process.exitCode) await server.stop();
}
