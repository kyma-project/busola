// Test-only, loopback-only fixture API. Never proxies requests to a real cluster.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createFixtureApi, extension } from './fixtures.js';
import { readSettings } from './report.js';

const buildDir = path.resolve(
  fileURLToPath(new URL('../../../../build/', import.meta.url)),
);
const mime = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.yaml': 'text/yaml',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
};

export function createServer(settings = readSettings()) {
  const api = createFixtureApi(settings.items);
  return http.createServer((request, response) => {
    const url = new URL(request.url, 'http://127.0.0.1');
    const send = (body, type = 'application/json', status = 200) => {
      response.writeHead(status, {
        'Content-Type': type,
        'Cache-Control': 'no-store',
      });
      response.end(
        request.method === 'HEAD'
          ? undefined
          : type === 'application/json'
            ? JSON.stringify(body)
            : body,
      );
    };
    if (url.pathname === '/__perf/health') return send(settings);
    if (url.pathname === '/active.env') return send('', 'text/plain');
    if (url.pathname === '/defaultConfig.yaml')
      return send(
        JSON.stringify({
          config: {
            features: {
              EXTENSIBILITY: { isEnabled: true },
              EXTENSIBILITY_INJECTIONS: { isEnabled: false },
              RESOURCE_VALIDATION: { isEnabled: false },
              SSO_LOGIN: { isEnabled: false },
            },
          },
        }),
        'text/yaml',
      );
    if (url.pathname === '/extensions/extensions.yaml')
      return send(JSON.stringify([extension]), 'text/yaml');
    if (/^\/extensions\/(statics|wizards)\.yaml$/.test(url.pathname))
      return send('[]', 'text/yaml');
    if (url.pathname.startsWith('/backend/')) {
      url.pathname = url.pathname.slice('/backend'.length);
      const body = api(
        url,
        request.method,
        request.headers.accept?.includes('apidiscovery.k8s.io'),
      );
      const detail = /\/(configmaps|perfitems)\/perf-(map|item)-\d+$/.test(
        url.pathname,
      );
      const reply = () =>
        body === undefined
          ? send(
              { message: 'Unknown fixture request' },
              'application/json',
              404,
            )
          : send(body);
      if (detail) setTimeout(reply, settings.apiDelayMs);
      else reply();
      return;
    }
    const file = path.resolve(buildDir, `.${decodeURIComponent(url.pathname)}`);
    if (!file.startsWith(buildDir + path.sep))
      return send({ message: 'Invalid path' }, 'application/json', 400);
    const target =
      fs.existsSync(file) && fs.statSync(file).isFile()
        ? file
        : path.extname(file)
          ? null
          : path.join(buildDir, 'index.html');
    if (!target)
      return send({ message: 'Asset not found' }, 'application/json', 404);
    response.writeHead(200, {
      'Content-Type': mime[path.extname(target)] || 'application/octet-stream',
      'Cache-Control': 'public, max-age=3600',
    });
    if (request.method === 'HEAD') response.end();
    else fs.createReadStream(target).pipe(response);
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!fs.existsSync(path.join(buildDir, 'index.html')))
    throw new Error('Run npm run build from the repository root first');
  const settings = readSettings();
  createServer(settings).listen(settings.port, '127.0.0.1', () =>
    console.log(`User-flow fixture server: http://127.0.0.1:${settings.port}`),
  );
}
