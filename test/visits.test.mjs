import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHosts, fixtureLook, project, route } from '../examples/visits/hosts.mjs';
import { DepartureDoor } from '../portals/doorway.mjs';

const cases = JSON.parse(readFileSync(new URL('../examples/visits/cases.json', import.meta.url)));
const person = { name: 'Sam', look: fixtureLook, email: 'hidden@example.org', wallet: 500, private: true };
const both = { name: true, look: true };
const here = { landmark: 'window', yaw: 1.5 };

for (const c of cases) test('visitor agreement • ' + c.case, () => {
  let time = 0;
  const hosts = createHosts({ now: () => time });
  Object.assign(hosts.policy, c.policy);
  const v = hosts.visitor(person);
  const attempt = v.prepare(v.offer(), c.choice);
  assert.deepEqual(v.status().source, here);
  assert.equal(v.destination(), null);
  if (c.interrupt === 'cancel') v.end(attempt.id, 'cancelled');
  if (c.interrupt === 'refuse') hosts.policy.admit = false;
  if (c.interrupt === 'update') hosts.policy.route.revision = '8';
  if (c.interrupt === 'expire') time = attempt.until;
  if (attempt.outcome === 'ready' && c.interrupt !== 'cancel') assert.equal(v.enter(attempt.id), c.outcome);
  assert.equal(v.status().outcome, c.outcome);
  assert.equal(v.inspect().otherSide, c.outcome);
  assert.equal(v.enter(attempt.id), 'invalid');
  if (c.outcome === 'entered') {
    const arrival = v.destination();
    assert.equal(arrival.landing, route.arrival);
    assert.equal(arrival.look.kind, c.look);
    assert.equal(arrival.name, c.name);
    assert.equal(v.status().source, null);
    assert.equal(v.end(attempt.id), 'returned');
    assert.equal(v.inspect().otherSide, 'returned');
    assert.equal(v.end(attempt.id), 'invalid');
  }
  assert.deepEqual(v.status().source, here);
  assert.equal(v.destination(), null);
});

test('only allowlisted, validated and independently consented data travels, once per visit', () => {
  assert.deepEqual(project(person, { name: 1, look: 'yes' }, ['name','look']), {});
  assert.deepEqual(project(person, { ...both, wallet: true }, ['look','name']), { name: 'Sam', look: fixtureLook });
  const v = createHosts().visitor(person);
  const first = v.prepare(v.offer(), both);
  v.enter(first.id);
  const avatar = v.destination();
  avatar.look.parts[0].size[0] = 900;
  assert.deepEqual(v.destination().look, fixtureLook);
  v.end(first.id);
  const second = v.prepare(v.offer());
  assert.notEqual(first.id, second.id);
  assert.equal(v.enter(first.id), 'invalid');
  assert.equal(v.enter(second.id), 'entered');
  assert.equal(v.destination().look.kind, 'light');
  assert.equal(v.destination().name, 'Guest');
  assert.equal(v.end(first.id), 'invalid');
  assert.equal(v.status().source, null);
});

test('reject an unknown required feature, unapproved route, invalid look or hidden fields', () => {
  const h = createHosts();
  const v = h.visitor({ ...person, look: { ...fixtureLook, url: 'https://example.org/a.js' } });
  const offer = v.offer();
  assert.equal(v.prepare(offer, {}, ['voice']).outcome, 'incompatible');
  h.policy.route.revision = '100';
  assert.equal(v.prepare(offer, both).outcome, 'stale');
  assert.deepEqual(v.status().source, here);
  const attempt = v.prepare(v.offer(), both);
  assert.equal(v.enter(attempt.id), 'entered');
  assert.equal(v.destination().look.kind, 'light');
  assert.equal(v.destination().name, 'Sam');
});

test('another visitor, origin, revision, instance or landing cannot spend the reservation', () => {
  const h = createHosts();
  const a = h.visitor(person), b = h.visitor();
  const one = a.prepare(a.offer()), two = b.prepare(b.offer());
  assert.equal(a.enter(two.id), 'invalid');
  assert.equal(b.enter(one.id), 'invalid');
  assert.equal(a.enter(one.id, b.inspect().peer), 'invalid');
  for (const field of Object.keys(route)) {
    assert.equal(a.enter(one.id, a.inspect().peer, { ...route, [field]: 'elsewhere' }), 'invalid');
  }
  assert.deepEqual(a.status().source, here);
  assert.equal(a.enter(one.id), 'entered');
  assert.equal(b.enter(two.id), 'entered');
  assert.notEqual(a.destination().id, b.destination().id);
});

test('reconcile a lost response, recheck return access, and revoke an active visit', () => {
  const h = createHosts();
  const v = h.visitor();
  const attempt = v.prepare(v.offer());
  assert.equal(v.prepare(v.offer()).outcome, 'conflict');
  v.enter(attempt.id); // Drop the reply.
  assert.deepEqual(v.status(), { outcome: 'entered', source: null });
  assert.equal(v.prepare(v.offer()).outcome, 'conflict');
  h.home.landmarkAvailable = false;
  h.policy.admit = false;
  assert.equal(v.destination(), null);
  assert.deepEqual(v.status(), { outcome: 'revoked', source: { landmark: 'public entrance', yaw: 0 } });
  assert.equal(v.inspect().otherSide, 'revoked');
});

test('a normal HTTPS door works independently and receives no visitor context', () => {
  const descriptor = JSON.parse(readFileSync(new URL('../examples/rileys-room-32.json', import.meta.url)));
  const door = new DepartureDoor();
  door.connectExternal(descriptor);
  assert.equal(door.visitURL, null);
  door.open();
  door.step(4);
  assert.equal(door.visitURL, descriptor.launch.url);
  door.close();
  assert.equal(door.visitURL, null);
});

test('one shared gallery event, separate admission, isolated audience and independent recovery', () => {
  const h = createHosts(), other = createHosts({ destination: { ...route, instance: 'west' } });
  const [lead, friend, third, refused] = Array.from({ length: 4 }, () => h.visitor());
  h.policy.admitSession = id => id !== refused.inspect().peer;
  const elsewhere = other.visitor();
  const arrivals = new Map();
  for (const v of [lead,friend,third,elsewhere]) {
    const attempt = v.prepare(v.offer());
    assert.equal(v.sky(true), null);
    assert.equal(v.enter(attempt.id), 'entered');
    arrivals.set(v,attempt.id);
  }
  assert.equal(refused.prepare(refused.offer()).outcome,'denied');
  assert.equal(refused.sky(true), null);
  assert.deepEqual(refused.status().source, here);
  assert.equal(lead.sky(), 'clear');
  assert.equal(friend.sky(true), 'rain');
  assert.equal(lead.sky(), 'rain');
  assert.equal(third.sky(), 'rain');
  assert.equal(elsewhere.sky(), 'clear');
  for (const [v,id] of arrivals) {
    assert.equal(v.end(id), 'returned');
    assert.deepEqual(v.status().source, here);
    assert.equal(v.sky(), null);
  }
});

test('style requires an approved light, explicit permission, advertised support and fresh acceptance', () => {
  const look = {version:fixtureLook.version,kind:'light',tint:'#ffb43d'};
  const person = {look,style:'orbit',role:'guide',inbox:'never'};
  const yes = {look:true,style:true}, fields = ['look','style'];
  assert.deepEqual(project(person,{style:true},fields),{});
  assert.deepEqual(project(person,{look:true},fields),{look});
  assert.deepEqual(project(person,yes,['look']),{look});
  assert.deepEqual(project({...person,style:'https://example.invalid/'},yes,fields),{look});
  assert.deepEqual(project({...person,look:fixtureLook},yes,fields),{look:fixtureLook});
  assert.deepEqual(project({...person,look:{...look,role:'guide'}},yes,fields),{});
  const hosts=createHosts(), v=hosts.visitor(person);
  hosts.policy.supported.push('style');
  for (const [choice, expected] of [[yes,'orbit'],[{look:true},undefined],[{},undefined]]) {
    const a=v.prepare(v.offer(),choice);
    assert.equal(v.enter(a.id),'entered');
    assert.equal(v.destination().style,expected);
    assert.equal(v.destination().role,undefined);
    assert.equal(v.end(a.id),'returned');
  }
  const a=v.prepare(v.offer(),yes);
  hosts.policy.supported=['look'];
  assert.equal(v.enter(a.id),'entered');
  assert.equal(v.destination().style,undefined);
});
