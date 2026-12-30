import { createExports as createAstroExports } from '@astrojs/cloudflare/entrypoints/server.js';
import type { SSRManifest } from 'astro';
declare const Request: typeof import('@cloudflare/workers-types').Request;

// Keep trailingSlash: always for HTML. Both API spellings must preserve the POST body
// instead of letting a slashless request fall through to the Pages index.html fallback.
export function createExports(manifest: SSRManifest) {
  const worker = createAstroExports(manifest).default;
  const fetch: typeof worker.fetch = (request, env, context) => {
    const url = new URL(request.url);
    if (url.pathname === '/api/inquiries') {
      url.pathname += '/';
      request = new Request(url.toString(), request);
    }
    if (url.pathname === '/api/inquiries/' && request.method !== 'POST') {
      return Promise.resolve(new Response(null, { status: 405, headers: { Allow: 'POST' } }));
    }
    return worker.fetch(request, env, context);
  };
  return { default: { fetch } };
}
