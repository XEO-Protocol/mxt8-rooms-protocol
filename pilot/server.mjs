import http from 'node:http';
import { openPilotStore } from './sqlite.mjs';
import { installGallery } from '../runtime/registry.mjs';
import { handlePlaces } from '../runtime/http.mjs';

// A loopback visitor preview. In MXT8 the private service binding supplies the account.
const port = Number(process.env.PORT || 4179);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid port');
const db = openPilotStore();
await installGallery(db);
const origin = 'http://127.0.0.1:' + port;
const server = http.createServer(async (req, res) => {
  try {
    if (
      req.headers.host !== '127.0.0.1:' + port ||
      !req.url.startsWith('/') ||
      req.url.startsWith('//')
    ) {
      res.writeHead(400).end();
      return;
    }
    if (req.url === '/') {
      res.writeHead(302, { location: '/places' }).end();
      return;
    }
    if (req.method !== 'GET') {
      res.writeHead(405, { allow: 'GET' }).end();
      return;
    }
    const response = await handlePlaces(new Request(origin + req.url), {
      db,
      roomsUrl: 'https://mxt8.app/rooms',
      authUrl: null,
    });
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch {
    res.writeHead(500).end('Pilot unavailable');
  }
});
server.listen(port, '127.0.0.1', () => console.log('MXT8 Rooms pilot: ' + origin + '/places'));
for (const signal of ['SIGTERM', 'SIGINT'])
  process.once(signal, () =>
    server.close(() => {
      db.close();
    }),
  );
