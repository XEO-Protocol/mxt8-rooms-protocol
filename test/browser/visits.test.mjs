import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { chromium } from 'playwright-core';
import { createHosts, fixtureLook, route } from '../../examples/visits/hosts.mjs';

// A loopback conformance test, never a public sign-in service. Give each host
// its own local, pre-paired session. Only the fixture knows the pairing.
async function endpoint(t, hostname, cookie) {
  const sessions = new Map();
  const id = randomUUID();
  const server = createServer(async (request, response) => {
    const send = (status, text = '') => response.writeHead(status, {
      'Cache-Control': 'no-store', 'Content-Type': 'text/html; charset=utf-8',
      'Referrer-Policy': 'same-origin', 'Content-Security-Policy': "default-src 'none'; form-action 'self'; frame-ancestors 'none'",
    }).end(text);
    if (request.headers.host !== new URL(origin).host) return send(400);
    if (request.url === '/favicon.ico') return send(204);
    if (request.headers.cookie !== cookie + '=' + id) return send(403);
    const session = sessions.get(id);
    if (!session) return send(403);
    if (request.method === 'GET' && request.url === '/') return send(200, session.view());
    if (request.method !== 'POST' || request.headers.origin !== origin ||
        request.headers['content-type'] !== 'application/x-www-form-urlencoded' ||
        !(Number(request.headers['content-length']) <= 256)) return send(403);
    let data = '';
    for await (const part of request) data += part;
    if (!session.perform(request.url, new URLSearchParams(data))) return send(409);
    response.writeHead(303, { Location: '/', 'Cache-Control': 'no-store' }).end();
  });
  server.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const origin = 'http://' + hostname + ':' + server.address().port;
  return { origin, install: session => sessions.set(id, session),
    cookie: { name: cookie, url: origin, value: id, httpOnly: true, sameSite: 'Lax' } };
}

test('two loopback origins • separate guest sessions, no duplicated arrival, fresh sharing and return', async t => {
  const home = await endpoint(t, '127.0.0.1', 'studio');
  const gallery = await endpoint(t, 'localhost', 'exhibition');
  const h = createHosts({ destination: { ...route, origin: gallery.origin } });
  const v = h.visitor({ name: 'Sam', look: fixtureLook, admin: true, inventory: [1] });
  let accepted, pending;
  const link = (name, url) => `<a rel="noreferrer noopener" href="${url}/">${name}</a>`;
  const action = (name, path, id) => `<form method="post" action="${path}"><input type="hidden" name="id" value="${id}"><button>${name}</button></form>`;
  home.install({
    view() {
      const here = v.status();
      if (here.outcome === 'entered') return link('Resume at gallery', gallery.origin);
      if (here.outcome === 'ready') return link('Go to gallery', gallery.origin) + action('Cancel', '/cancel', pending.id);
      accepted = v.offer();
      return `<p>${here.source.landmark} · ${here.source.yaw} · ${here.outcome}</p>
        <form method="post" action="/prepare">Gallery · ${accepted.destination.origin} · foyer · return home
        <label><input type="checkbox" name="name">Share Sam</label>
        <label><input type="checkbox" name="look">Share purple figure</label><button>Prepare</button></form>
        <a href="https://independent.example.org/" target="_blank" rel="noreferrer noopener">Direct visit</a>`;
    },
    perform(path, data) {
      if (path === '/cancel') return v.end(data.get('id'), 'cancelled') === 'cancelled';
      if (path !== '/prepare') return false;
      pending = v.prepare(accepted, { name: data.has('name'), look: data.has('look') });
      return ['denied','ready'].includes(pending.outcome);
    },
  });
  gallery.install({
    view() {
      const at = v.destination();
      if (at) return `<p>${at.landing} · ${at.name} · ${at.look.kind}</p>` + action('Return', '/return', at.id);
      return (v.status().outcome === 'ready' ? action('Enter', '/enter', pending.id) : '') + link('Home', home.origin);
    },
    perform(path, data) {
      if (path === '/enter') return v.enter(data.get('id')) === 'entered';
      return path === '/return' && v.end(data.get('id')) === 'returned';
    },
  });

  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
  t.after(() => browser.close());
  const context = await browser.newContext();
  await context.addCookies([home.cookie, gallery.cookie]);
  context.setDefaultTimeout(6500);
  let page = await context.newPage();
  const press = name => page.getByText(name, { exact: true }).click();
  const check = async text => { await page.getByText(text, { exact: true }).waitFor(); };
  const other = await browser.newPage();
  assert.equal((await other.request.get(gallery.origin)).status(), 403);
  await page.goto(home.origin);
  await check('window · 1.5 · home');
  await press('Prepare');
  await press('Cancel');
  await check('window · 1.5 · cancelled');
  h.policy.admit = false;
  await press('Prepare');
  await check('window · 1.5 · denied');
  h.policy.admit = true;
  for (const choice of ['guest','both','decline']) {
    if (choice === 'both') {
      await page.getByLabel('Share Sam').check();
      await page.getByLabel('Share purple figure').check();
    }
    await press('Prepare');
    const [navigation] = await Promise.all([page.waitForRequest(r => r.url() === gallery.origin + '/'), press('Go to gallery')]);
    assert.equal(navigation.headers().referer, undefined);
    assert.equal(await page.evaluate(() => document.cookie), '');
    assert.equal(v.destination(), null);
    if (choice === 'both') {
      // Commit at the host, then suppress the HTTP reply. Recovery only reads status.
      await page.route(gallery.origin + '/enter', async request => {
        const result = await request.fetch({ maxRedirects: 0 });
        assert.equal(result.status(), 303);
        await request.abort();
      }, { times: 1 });
      await press('Enter');
      assert.equal(v.status().source, null);
      await page.close();
      page = await context.newPage();
      await page.goto(home.origin);
      await press('Resume at gallery');
    } else await press('Enter');
    const expected = choice === 'both' ? 'foyer · Sam · figure' : 'foyer · Guest · light';
    await check(expected);
    assert.equal(page.url(), gallery.origin + '/');
    assert.equal(v.status().source, null);
    const first = v.destination().id;
    await page.reload();
    await check(expected);
    assert.equal(v.destination().id, first);
    assert.equal(v.enter(first), 'invalid');
    assert.doesNotMatch(await page.content(), /admin|inventory|studio=|exhibition=/);
    if (choice === 'decline') h.home.allowReturn = false;
    await press('Return');
    await press('Home');
    await check(choice === 'decline' ? 'public entrance · 0 · returned' : 'window · 1.5 · returned');
    assert.equal(v.destination(), null);
  }
  // No directory, no outbound Internet. Simulate an unrelated HTTPS site.
  await context.route('https://**', r => r.request().url() === 'https://independent.example.org/' ?
    r.fulfill({ contentType: 'text/html', body: 'Independent visit' }) : r.abort());
  const [direct] = await Promise.all([context.waitForEvent('page'), press('Direct visit')]);
  await direct.waitForLoadState();
  assert.equal(direct.url(), 'https://independent.example.org/');
  assert.deepEqual(await direct.evaluate(() => [opener, document.referrer, document.cookie]), [null, '', '']);
  await direct.close();
  await check('public entrance · 0 · returned');
});
