import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import test from 'node:test';
import { chromium } from 'playwright-core';
import { openRegistry } from '../../pilot/sqlite.mjs';
import { handlePlaces } from '../../runtime/http.mjs';
import { myPlaces } from '../../runtime/registry.mjs';

// Use real browser form navigation. A hand-written Origin header would mask
// regressions in the page's referrer policy. Account and site proof are fixtures.
test('Chrome creates, verifies, shares, renews and withdraws a place', async t => {
  const db = openRegistry();
  t.after(() => db.close());
  const actor = { owner: 'test-owner' };
  let now = Date.now();
  let uploaded;
  const origins = [];
  const server = createServer(async (req, res) => {
    if (req.headers.host !== new URL(origin).host) return res.writeHead(400).end();
    const body = [];
    for await (const chunk of req) body.push(chunk);
    if (req.method === 'POST') origins.push(req.headers.origin);
    const response = await handlePlaces(new Request(origin + req.url, {
      method: req.method,
      headers: req.headers,
      body: body.length ? Buffer.concat(body) : undefined,
    }), {
      db, actor, clock: () => now,
      verifyFile: async f => uploaded?.url === f.url && uploaded?.value === f.value,
      verifyDNS: async () => false,
    });
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  t.after(() => { server.closeAllConnections(); server.close(); });
  const browser = await chromium.launch(process.env.CHROME_PATH
    ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  page.setDefaultTimeout(6000);
  const current = () => myPlaces(db, actor.owner, now)[0];
  const submit = async name => {
    const [response] = await Promise.all([
      page.waitForNavigation(),
      page.getByRole('button', { name, exact: true }).tap(),
    ]);
    assert.equal(origins.at(-1), origin, name);
    assert.equal(response.status(), 200, name);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  };
  await page.goto(origin + '/places/manage');
  await page.getByRole('link', { name: 'Personal space' }).click();
  const field = page.getByRole('textbox', { name: 'Connection descriptor JSON' });
  const descriptor = JSON.parse(await field.inputValue());
  assert.equal(descriptor.kind, 'profile');
  descriptor.launch.url = 'https://my-place.github.io/music/';
  await field.fill(JSON.stringify(descriptor));
  await submit('Create private draft');
  assert.equal(current().status, 'draft');
  const listing = origin + '/places/' + current().id;
  const file = current().file;
  assert.equal(file.url, descriptor.launch.url + file.filename);
  assert.ok((await page.locator('main').innerText()).includes(file.url));
  const [download] = await Promise.all([
    page.waitForEvent('download'), page.getByRole('link', { name: 'Download verification file' }).tap(),
  ]);
  assert.equal(download.suggestedFilename(), file.filename);
  const text = await readFile(await download.path(), 'utf8');
  assert.equal(text, file.value + '\n');
  uploaded = { url: file.url, value: text.trimEnd() };
  await submit('Check verification file');
  assert.equal(current().status, 'draft');
  assert.equal(await page.getByText('Website file verified').count(), 1);
  assert.equal(await page.locator('select').inputValue(), 'link');
  await submit('Publish this revision');
  assert.equal(current().publication.audience, 'link');
  const visible = async () => (await (await fetch(origin + '/api/places')).json()).places.length;
  assert.equal(await visible(), 0);
  assert.equal((await fetch(listing)).status, 200);
  await page.locator('select').selectOption('public');
  await submit('Update audience');
  assert.equal(await visible(), 1);
  now = current().publication.expiresAt;
  await page.reload();
  assert.equal(await page.getByText('Listing expired', { exact: true }).count(), 1);
  assert.equal(await page.getByText('View published place').count(), 0);
  assert.equal((await fetch(listing)).status, 404);
  await submit('Start renewal');
  assert.notEqual(current().file.value, file.value);
  uploaded = current().file;
  await submit('Check verification file');
  assert.equal(await page.locator('select').inputValue(), 'public');
  await submit('Publish this revision');
  assert.equal((await fetch(listing)).status, 200);
  await submit('Withdraw published place');
  assert.equal((await fetch(listing)).status, 404);
  assert.equal(await visible(), 0);
});
