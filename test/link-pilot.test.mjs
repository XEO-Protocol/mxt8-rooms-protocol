import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openRegistry } from '../pilot/sqlite.mjs';
import { handlePlaces, checkDNS, checkFile } from '../runtime/http.mjs';
import { siteProof } from '../runtime/site-proof.mjs';
import {
  eraseOwner,
  pilotGallery,
  GALLERY_ID,
  installGallery,
  publicOwners,
  sha256,
} from '../runtime/registry.mjs';

const base = 'https://mxt8.example';
const descriptor = (changes = {}) =>
  JSON.stringify({
    ...pilotGallery,
    title: 'Studio',
    slug: 'my-studio',
    launch: { mode: 'external-web', url: 'https://studio.example/visit/' },
    ...changes,
  });
const actor = { owner: 'sample-account', admin: false };
async function fixture(t) {
  const db = openRegistry();
  t.after(() => db.close());
  const state = { db, clock: () => 100000, verifyDNS: async () => true };
  await installGallery(db);
  async function get(path, user) {
    return handlePlaces(new Request(base + path), { ...state, actor: user });
  }
  async function post(path, input, options = {}) {
    const { user = actor, key = crypto.randomUUID(), origin = base } = options;
    return handlePlaces(
      new Request(base + path, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin,
          'idempotency-key': key,
        },
        body: JSON.stringify(input),
      }),
      { ...state, actor: user },
    );
  }
  const create = (text = descriptor(), opts) => post('/api/places', { descriptorText: text }, opts);
  const change = (draft, op, params = {}, opts) =>
    post('/api/places/' + draft.id + '/' + op, { generation: draft.generation, ...params }, opts);
  async function publish(draft, audience = 'public') {
    const proof = await (await change(draft, 'verify')).json();
    const result = await change(proof, 'publish', { audience, digest: proof.digest });
    assert.equal(result.status, 200);
    return result.json();
  }
  return { db, state, get, post, create, change, publish };
}

test('creator forms preserve a same-origin POST while public visits suppress the referrer', async t => {
  const f = await fixture(t);
  for (const user of [undefined, actor]) {
    const manage = await f.get('/places/manage', user);
    assert.equal(manage.headers.get('referrer-policy'), 'same-origin');
  }
  for (const path of ['/places', '/places/' + GALLERY_ID, '/api/places/mine']) {
    assert.equal((await f.get(path, actor)).headers.get('referrer-policy'), 'no-referrer');
  }
  for (const origin of [null, 'null', 'https://elsewhere.example', base]) {
    const response = await handlePlaces(new Request(base + '/places/manage/create', {
      method: 'POST',
      headers: origin ? { origin } : {},
      body: new URLSearchParams({ key: crypto.randomUUID(), descriptorText: descriptor() }),
    }), { ...f.state, actor });
    assert.equal(response.status, origin === base ? 303 : 403);
  }
});

test('all six current examples and a plain HTTPS origin work through registration and entry', async t => {
  const f = await fixture(t);
  for (const name of ['business-venue', 'personal-room', 'game-world', 'virtual-shop', 'gallery', 'rileys-room-32', 'root']) {
    const source = name === 'root' ? descriptor({ launch: { mode: 'external-web', url: 'https://shop.example.org' } })
      : readFileSync(new URL('../examples/' + name + '.json', import.meta.url), 'utf8');
    const created = await f.create(source);
    assert.equal(created.status, 201, name);
    const live = await f.publish(await created.json(), 'link');
    assert.equal(live.digest, await sha256(source));
    const place = await (await f.get('/api/places/' + live.id)).json();
    assert.equal((await f.get(place.enter)).headers.get('location'), new URL(JSON.parse(source).launch.url).href);
  }
});

test('Riley’s real descriptor and the curated directory agree and launch only the pinned URL', async (t) => {
  const { get, db } = await fixture(t);
  const source = readFileSync(new URL('../examples/rileys-room-32.json', import.meta.url), 'utf8');
  assert.deepEqual(JSON.parse(source), pilotGallery);
  await installGallery(db);
  const { places } = await (await get('/api/places')).json();
  assert.equal(places.length, 1);
  const [p] = places;
  assert.equal(p.id, GALLERY_ID);
  assert.equal(p.authority, 'operator-listed');
  assert.equal(p.digest, await sha256(source));
  assert.deepEqual(p.capabilities, []);
  assert.equal(p.cost.maximumPower, 0);
  const page = await get(p.href);
  assert.match(await page.text(), /noopener noreferrer/);
  const visit = await get(p.enter);
  assert.equal(visit.status, 303);
  assert.equal(visit.headers.get('location'), pilotGallery.launch.url);
  assert.equal(visit.headers.get('referrer-policy'), 'no-referrer');
  assert.equal(visit.headers.get('cache-control'), 'private, no-store');
  assert.equal((await get(p.href + '/enter')).status, 400);
  assert.equal((await get(p.enter + '&target=https://studio.example/')).status, 400);
  assert.equal((await get(p.href + '/enter?v=2')).status, 409);
});

test('account, origin, file validation and generation checks precede publication', async (t) => {
  const f = await fixture(t);
  assert.equal((await f.create(descriptor(), { user: null })).status, 401);
  assert.equal((await f.create(descriptor(), { origin: 'https://studio.example' })).status, 403);
  assert.equal((await f.create(descriptor(), { key: 'short' })).status, 400);
  assert.equal((await f.create('not JSON')).status, 422);
  assert.equal(
    (
      await f.create(
        descriptor({ capabilities: [{ id: 'org.example.example', major: 1, required: true }] }),
      )
    ).status,
    422,
  );
  const draft = await (await f.create()).json();
  assert.equal(draft.publishedVersion, null);
  assert.equal((await f.get('/api/places/' + draft.id)).status, 404);
  assert.equal((await f.get('/api/places/mine')).status, 401);
  assert.equal((await f.change(draft, 'verify', {}, { user: { owner: 'other' } })).status, 404);
  assert.equal(
    (await f.change(draft, 'publish', { digest: draft.digest, audience: 'public' })).status,
    403,
  );
  f.state.verifyDNS = async (name, value) => {
    assert.equal(name, '_mxt8-place.studio.example');
    assert.equal(value, draft.dns.value);
    return false;
  };
  assert.equal((await f.change(draft, 'verify')).status, 422);
  assert.equal((await f.change(draft, 'verify', { generation: 2 })).status, 409);
});

test('only public editions appear in search; changed drafts cannot redirect an outstanding link', async (t) => {
  const f = await fixture(t);
  const draft = await (await f.create()).json();
  const link = await f.publish(draft, 'link');
  const listed = await (await f.get('/api/places')).json();
  assert.equal(listed.places.length, 1);
  const prior = await (await f.get('/api/places/' + draft.id)).json();
  const text = descriptor({ launch: { mode: 'external-web', url: 'https://second.example/room/' } });
  const edit = await (await f.change(link, 'edit', { descriptorText: text })).json();
  assert.equal(edit.status, 'published');
  assert.equal(edit.publication.url, link.descriptor.launch.url);
  assert.equal(edit.publication.audience, 'link');
  assert.notEqual(edit.publication.digest, edit.digest);
  assert.match(await (await f.get('/places/manage?id=' + edit.id, actor)).text(), /unpublished changes/);
  assert.equal(edit.verifiedUntil, 0);
  assert.notEqual(edit.dns.value, draft.dns.value);
  assert.equal((await f.get(prior.enter)).headers.get('location'), 'https://studio.example/visit/');
  const publicEdition = await f.publish(edit);
  assert.equal((await f.get(prior.enter)).status, 409);
  const p = await (await f.get('/api/places/' + draft.id)).json();
  assert.equal((await f.get(p.enter)).headers.get('location'), 'https://second.example/room/');
  assert.equal((await (await f.get('/api/places')).json()).places.length, 2);
  await f.change(publicEdition, 'withdraw');
  assert.equal((await f.get(p.enter)).status, 404);
  assert.equal((await f.get(p.href)).status, 404);
});

test('query matches only public display fields and uses the same owner candidates as the directory', async (t) => {
  const f = await fixture(t);
  const text = descriptor({kind:'print-studio',description:'A quiet workshop',extensions:{'org.example.notes':{value:'private-metadata'}}});
  const d = await (await f.create(text)).json();
  const matches = async query => (await (await f.get('/api/places?q='+encodeURIComponent(query))).json()).places.map(p=>p.id);
  assert.deepEqual(await matches('workshop'), []);
  const link = await f.publish(d, 'link');
  assert.deepEqual(await matches('workshop'), []);
  const pub = await (await f.change(link,'publish',{audience:'public',digest:link.digest})).json();
  for (const query of ['WORKSHOP','print-studio',' quiet ']) assert.deepEqual(await matches(query),[d.id]);
  assert.deepEqual(await matches('private-metadata'), []);
  assert.deepEqual(publicOwners(f.db,base+'/api/places?q=WORKSHOP',100000),[actor.owner]);
  assert.deepEqual(publicOwners(f.db,base+'/places?q=private-metadata',100000),[]);
  f.state.allowed = [];
  assert.deepEqual(await matches('workshop'), []);
  f.state.allowed = [actor.owner];
  assert.deepEqual((await (await f.get('/api/places?q=workshop&after='+d.id)).json()).places,[]);
  assert.equal((await f.get('/api/places?q='+'a'.repeat(101))).status,400);
  assert.match(await (await f.get('/places?q=%3Ctext%3E')).text(),/value="&lt;text&gt;"/);
  await f.change(pub,'withdraw');
  assert.deepEqual(await matches('workshop'), []);
});

test('same command receipts replay across concurrent retries and changed data conflicts', async (t) => {
  const f = await fixture(t),
    key = crypto.randomUUID();
  const [r1, r2] = await Promise.all([f.create(descriptor(), { key }), f.create(descriptor(), { key })]);
  const d = await r1.json();
  assert.deepEqual(d, await r2.json());
  assert.equal((await f.create(descriptor({ title: 'Revision' }), { key })).status, 409);
  assert.equal((await (await f.get('/api/places/mine', actor)).json()).places.length, 1);
  const verified = await (await f.change(d, 'verify')).json();
  assert.equal(
    (await f.change(verified, 'publish', { audience: 'public', digest: 'stale' })).status,
    409,
  );
});

test('an asynchronous DNS response cannot verify an edited draft; elapsed proofs stop visits', async (t) => {
  const f = await fixture(t),
    draft = await (await f.create()).json();
  let started, finish;
  const checking = new Promise((ok) => {
    started = ok;
  });
  f.state.verifyDNS = async () => {
    started();
    return new Promise((ok) => {
      finish = ok;
    });
  };
  const pending = f.change(draft, 'verify');
  await checking;
  const edited = await (
    await f.change(draft, 'edit', { descriptorText: descriptor({ revision: '2' }) })
  ).json();
  finish(true);
  assert.equal((await pending).status, 409);
  f.state.verifyDNS = async () => true;
  const live = await f.publish(edited);
  const profile = await (await f.get('/api/places/' + live.id)).json();
  f.state.clock = () => live.verifiedUntil;
  assert.equal((await f.get(profile.enter)).status, 404);
  assert.equal((await f.change(live, 'verify')).status, 410);
});

test('operator suspension hides a listing and blocks publication; replay does not undo later moderation', async (t) => {
  const f = await fixture(t),
    d = await f.publish(await (await f.create()).json());
  const path = '/api/places/' + d.id;
  assert.equal((await f.post(path + '/suspend', {})).status, 403);
  const options = { user: { owner: 'moderator', admin: true }, key: crypto.randomUUID() };
  assert.equal((await f.post(path + '/suspend', {}, options)).status, 200);
  const ownerPage = await (await f.get('/places/manage?id=' + d.id, actor)).text();
  assert.match(ownerPage, /Listing suspended/);
  assert.doesNotMatch(ownerPage, /View published place|Publish this revision/);
  assert.equal((await f.get(path)).status, 404);
  assert.equal((await f.change(d, 'publish', { digest: d.digest, audience: 'link' })).status, 403);
  await f.post(path + '/restore', {}, { user: options.user });
  await f.post(path + '/suspend', {}, options);
  assert.equal((await f.get(path)).status, 200);
});

test('renewal rotates a code without altering a live listing or the bytes under review', async t => {
  const f = await fixture(t);
  const live = await f.publish(await (await f.create()).json());
  const page = () => f.get('/places/manage?id=' + live.id, actor).then(r => r.text());
  const mine = async () => (await (await f.get('/api/places/mine', actor)).json()).places[0];
  const review = '/places/' + live.id;
  assert.match(await page(), /DNS record verified/);
  const opts = { key: crypto.randomUUID() };
  const renewed = await (await f.change(live, 'renew', {}, opts)).json();
  assert.deepEqual(await (await f.change(live, 'renew', {}, opts)).json(), renewed);
  assert.equal(renewed.digest, live.digest);
  assert.equal(renewed.descriptorText, live.descriptorText);
  assert.notEqual(renewed.dns.value, live.dns.value);
  assert.equal(renewed.verifiedBy, null);
  assert.equal(renewed.publication.expiresAt, live.verifiedUntil);
  assert.equal((await f.get(review)).status, 200);
  assert.equal((await f.change(live, 'verify')).status, 409);
  assert.equal((await f.change(renewed, 'publish', { audience: 'link', digest: live.digest })).status, 403);
  f.state.clock = () => renewed.challengeUntil;
  assert.equal((await f.change(renewed, 'verify')).status, 410);
  assert.match(await page(), /Verification code expired/);
  assert.equal((await mine()).status, 'published');
  f.state.clock = () => live.verifiedUntil;
  assert.equal((await f.get(review)).status, 404);
  assert.equal((await mine()).status, 'expired');
  assert.equal((await mine()).publishedVersion, null);
  assert.doesNotMatch(await page(), /View published place/);
  const again = await (await f.change(renewed, 'renew')).json();
  const back = await f.publish(again);
  assert.equal(back.id, live.id);
  assert.ok(back.verifiedUntil > live.verifiedUntil);
  assert.equal((await f.get(review)).status, 200);
});

test('file challenges use a fixed provider, project, directory and registry filename', () => {
  for (const host of ['author.github.io', 'my-room.pages.dev', 'art.netlify.app', 'shop.vercel.app']) {
    for (const path of ['', 'music/room-1/']) {
      const base = 'https://' + host + '/' + path;
      for (const entry of ['', 'index.html?visit=1#door']) {
        assert.deepEqual(siteProof(base + entry, 'id', 'token'), {
          filename: 'mxt8-place-id.txt', url: base + 'mxt8-place-id.txt', value: 'token',
        });
      }
    }
  }
  for (const url of ['http://owner.github.io/', 'https://example.org/', 'https://github.io/',
    'https://owner.github.io.example.org/', 'https://alias.site.pages.dev/', 'https://site.pages.dev:8443/',
    'https://site.pages.dev/%2F/', 'https://site.pages.dev//', 'https://site.pages.dev/test.html',
    'https://site.pages.dev/room', 'https://user@owner.github.io/']) {
    assert.equal(siteProof(url, 'id', 'token'), null, url);
  }
});

test('website proof accepts only an exact, small plain text response without redirects', async () => {
  const file = siteProof('https://owner.github.io/room/', 'id', 'proof');
  for (const ending of ['', '\n', '\r\n']) {
    const match = await checkFile(file, async (url, init) => {
      assert.equal(url, file.url);
      assert.equal(init.redirect, 'manual');
      assert.deepEqual(init.headers, { accept: 'text/plain' });
      assert.ok(init.signal instanceof AbortSignal);
      return new Response('proof' + ending);
    });
    assert.equal(match, true);
  }
  for (const reply of [
    new Response('other'), new Response('proof\n\n'), new Response('proof', { status: 404 }),
    new Response('proof', { headers: { 'content-type': 'text/html' } }),
    new Response('proof', { headers: { 'content-length': '513' } }),
    new Response('proof' + ' '.repeat(513)), Response.redirect('https://elsewhere.example/', 302),
  ]) assert.equal(await checkFile(file, async () => reply), false);
  await assert.rejects(checkFile(file, async () => new Response(null, { status: 503 })), /file_temporarily_unavailable/);
  await assert.rejects(checkFile(file, async () => { throw Error(); }), /file_temporarily_unavailable/);
});

const hosted = () => descriptor({ launch: { mode: 'external-web', url: 'https://shop.pages.dev/shop/' } });
test('file verification is scoped to the owner, draft and deadline, with distinct public evidence', async t => {
  const f = await fixture(t);
  const d = await (await f.create(hosted())).json();
  const ordinary = await (await f.create(descriptor({ slug: 'other-place' }))).json();
  const download = '/places/manage?id=' + d.id + '&download=' + d.generation;
  const attachment = await f.get(download, actor);
  assert.equal(attachment.headers.get('referrer-policy'), 'no-referrer');
  assert.equal(attachment.headers.get('content-disposition'), 'attachment; filename="' + d.file.filename + '"');
  assert.equal(await attachment.text(), d.file.value + '\n');
  assert.equal((await f.get(download, { owner: 'other' })).status, 404);
  assert.equal((await f.get(download)).status, 401);
  let calls = 0;
  f.state.verifyFile = async file => { calls++; assert.deepEqual(file, d.file); return false; };
  assert.equal((await f.change(ordinary, 'verify-file')).status, 422);
  assert.equal((await f.change(d, 'verify-file', { url: d.file.url })).status, 400);
  assert.equal((await f.change(d, 'verify-file', {}, { user: { owner: 'other' } })).status, 404);
  assert.equal(calls, 0);
  assert.equal((await f.change(d, 'verify-file')).status, 422);
  assert.equal(calls, 1);
  f.state.verifyFile = async file => file.value === d.file.value;
  const checked = await (await f.change(d, 'verify-file')).json();
  assert.equal((await f.get(download, actor)).status, 409);
  assert.equal(checked.verifiedBy, 'file-verified');
  assert.equal(checked.verifiedUntil, f.state.clock() + 30 * 86400000);
  const live = await (await f.change(checked, 'publish', { audience: 'link', digest: checked.digest })).json();
  assert.equal(live.publication.authority, 'file-verified');
  const page = await (await f.get('/places/' + d.id)).text();
  assert.match(page, /Website file verified/);
  assert.doesNotMatch(page, /Destination domain verified|mxt8-place=/);
  const fresh = await (await f.change(live, 'renew')).json();
  assert.equal(fresh.verifiedBy, null);
  assert.equal((await f.change(fresh, 'verify-file')).status, 422);
  f.state.verifyFile = async () => true;
  assert.equal((await f.change(fresh, 'verify-file')).status, 200);
  assert.equal(f.db.rows('SELECT * FROM file_proofs').length, 1);
  await eraseOwner(f.db, actor.owner, f.state.clock());
  assert.equal(f.db.rows('SELECT * FROM file_proofs').length, 0);
});

test('a code that expires or changes during a file check cannot verify the place', async t => {
  const f = await fixture(t);
  const d = await (await f.create(hosted())).json();
  let now = f.state.clock();
  f.state.clock = () => now;
  f.state.verifyFile = async () => { now = d.challengeUntil; return true; };
  assert.equal((await f.change(d, 'verify-file')).status, 410);
  const fresh = await (await f.change(d, 'renew')).json();
  f.state.verifyFile = async () => { await f.change(fresh, 'renew'); return true; };
  assert.equal((await f.change(fresh, 'verify-file')).status, 409);
  assert.equal(f.db.rows('SELECT * FROM file_proofs').length, 0);
});

test('DNS checks use the fixed resolver, exact TXT owner, explicit match and bounded errors', async () => {
  const name = '_mxt8-place.studio.example',
    value = 'mxt8-place=' + crypto.randomUUID();
  const answer =
    (record, status = 0) =>
    async (url, init) => {
      assert.equal(url.origin, 'https://cloudflare-dns.com');
      assert.equal(url.searchParams.get('name'), name);
      assert.equal(init.redirect, 'manual');
      return Response.json({ Status: status, Answer: [record] });
    };
  const txt = { type: 16, name: name + '.', data: JSON.stringify(value) };
  await assert.rejects(checkDNS(name, value, async () => Response.redirect('https://studio.example/',302)), /dns_temporarily_unavailable/);
  assert.equal(await checkDNS(name, value, answer(txt)), true);
  assert.equal(await checkDNS(name, value, answer({ ...txt, name: 'other.example.' })), false);
  assert.equal(await checkDNS(name, value, answer({ ...txt, type: 1 })), false);
  assert.equal(await checkDNS(name, value, answer(txt, 3)), false);
  await assert.rejects(checkDNS(name, value, answer(txt, 2)), /dns_temporarily_unavailable/);
});

test('a restart preserves registrations and moderation, including the curated pilot', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'mxt8-places-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, 'registry.sqlite');
  let db = openRegistry(path);
  await installGallery(db);
  const req = new Request(base + '/api/places/' + GALLERY_ID + '/suspend', {
    method: 'POST',
    headers: {
      origin: base,
      'content-type': 'application/json',
      'idempotency-key': crypto.randomUUID(),
    },
    body: '{}',
  });
  assert.equal(
    (await handlePlaces(req, { db, actor: { owner: 'moderator', admin: true } })).status,
    200,
  );
  db.close();
  db = openRegistry(path);
  try {
    await installGallery(db);
    assert.equal((await handlePlaces(new Request(base + '/places/' + GALLERY_ID), { db })).status, 404);
  } finally {
    db.close();
  }
});

test('first-party account checks gate listing and direct entry, even with a pinned revision', async (t) => {
  const f = await fixture(t),
    d = await f.publish(await (await f.create()).json());
  const p = await (await f.get('/api/places/' + d.id)).json();
  assert.deepEqual(publicOwners(f.db, base + p.enter, 100000), [actor.owner]);
  assert.deepEqual(publicOwners(f.db, base + '/api/places', 100000), [actor.owner]);
  assert.deepEqual(publicOwners(f.db, base + '/places/' + GALLERY_ID, 100000), []);
  f.state.allowed = [];
  assert.equal((await f.get(p.href)).status, 404);
  assert.equal((await f.get(p.enter)).status, 404);
  assert.equal((await (await f.get('/api/places')).json()).places.length, 1);
  f.state.allowed = [actor.owner];
  assert.equal((await f.get(p.enter)).status, 303);
});

test('erasing an owner removes drafts, editions, receipts and outstanding entry links', async (t) => {
  const f = await fixture(t),
    key = crypto.randomUUID();
  const d = await f.publish(await (await f.create(descriptor(), { key })).json());
  const p = await (await f.get('/api/places/' + d.id)).json();
  await eraseOwner(f.db, actor.owner, 100000);
  await eraseOwner(f.db, actor.owner, 100000);
  assert.equal((await f.get(p.enter)).status, 404);
  assert.deepEqual((await (await f.get('/api/places/mine', actor)).json()).places, []);
  assert.equal((await f.create(descriptor(), { key })).status, 403);
  assert.equal(f.db.rows('SELECT place FROM editions WHERE place=?', d.id).length, 0);
  assert.equal(f.db.rows('SELECT key FROM commands WHERE owner=?', actor.owner).length, 0);
  assert.equal((await f.get('/places/' + GALLERY_ID)).status, 200);
});
