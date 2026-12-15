import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const base = new URL('../../', import.meta.url);
const entry = '/examples/animated-portals/';
const allowed = new Map([
  ...['index.html', 'style.css', 'app.mjs', 'controls.mjs', 'studios.mjs', 'copper-rings.mjs'].map(name => [entry + name, entry + name]),
  [entry + 'vendor/three.module.js', '/node_modules/three/build/three.module.js'],
  [entry + 'vendor/three.core.js', '/node_modules/three/build/three.core.js'],
  ...['/controls/profile.mjs', '/controls/input.mjs', '/examples/rileys-room-32.json', '/runtime/descriptor.mjs', '/runtime/schema.generated.mjs',
    '/portals/doorway.mjs', '/portals/aperture.mjs', '/portals/walkthrough.mjs', '/portals/portal-math.mjs', '/portals/portal-sequence.mjs',
    ...['styles', 'bubble', 'bubble-styles', 'preview-crop', 'paired-camera', 'renderer', 'portal-bloom', 'portal-energy-state', 'portal-energy', 'liquid-portal',
      'garage-portal-style', 'garage-green-portal'].map(name => '/portals/three/' + name + '.mjs')].map(path => [path, path]),
]);
const types = { html: 'text/html; charset=utf-8', css: 'text/css', json: 'application/json', js: 'text/javascript', mjs: 'text/javascript' };
const port = Number(process.env.PORT ?? 4180);
const server = createServer(async (request, response) => {
  const { pathname: path, search } = new URL(request.url, 'http://localhost');
  if (path === '/' || path === entry.slice(0, -1)) {
    response.writeHead(302, { Location: entry + search }).end();
    return;
  }
  const file = allowed.get(path === entry ? entry + 'index.html' : path);
  if (!file) { response.writeHead(404).end(); return; }
  try {
    const data = await readFile(new URL(file.slice(1), base));
    response.writeHead(200, { 'Content-Type': types[file.split('.').pop()], 'Cache-Control': 'no-store' }).end(data);
  } catch {
    response.writeHead(404).end('Example file unavailable. Run npm ci --ignore-scripts first.');
  }
}).listen(port, '127.0.0.1', () => process.stdout.write(`Animated portals: http://127.0.0.1:${server.address().port}${entry}\n`));
