import test from 'node:test';
import assert from 'node:assert/strict';
import { passage } from '../examples/visits/passage.mjs';
import { pairOpenings, openingWindow } from '../portals/walkthrough.mjs';

const frame = { x: 0, y: 1.05, z: 0, yaw: 0, width: .9, height: 2.1 };
const pair = pairOpenings({ ...frame, width: 2.4 }, frame);
const start = { x: 0, y: 1.4, z: .06, yaw: 0 }, end = { ...start, z: -.06 };
function session() {
  const opening = { ...openingWindow(0), token: 'door' };
  const guests = Array.from({ length: 5 }, () => ({ token: 'door', side: 'a', revision: 0, route: 'b',
    linked: true, admitted: true, safe: true }));
  const config = { opening, pair, route: 'b', time: 0, now: () => config.time, read: v => v, admit: v => v.admitted,
    clear: v => v.safe,
    commit(v, attempt) {
      if (attempt.revision !== v.revision || attempt.token !== v.token) return false;
      v.side = attempt.route;
      v.revision++;
      return true;
    } };
  return { guests, config, door: passage(config) };
}

test('each guest consents independently and moves once, late followers stay on their side', () => {
  const { guests, config, door } = session();
  const travellers = guests.map(door.consentFor);
  assert.throws(() => door.consentFor(guests[0]));
  travellers.forEach((p, i) => p.answer(i !== 1));
  assert.equal(travellers[1].answer(true), false);
  assert.equal(travellers[0].cross(start, end), false);
  config.time = 4000;
  assert.equal(travellers[0].cross({ ...start, x: .4 }, { ...end, x: .4 }), false);
  assert.equal(travellers[0].cross(start, end), true);
  assert.equal(travellers[0].cross(start, end), false);
  assert.equal(travellers[1].cross(start, end), false);
  guests[2].admitted = false;
  assert.equal(travellers[2].cross(start, end), false);
  travellers[3].release();
  assert.equal(travellers[3].cross(start, end), false);
  config.time = 64000;
  assert.equal(travellers[4].cross(start, end), false);
  assert.deepEqual(guests.map(p => p.side), ['b','a','a','a','a']);
});

test('closing, retargeting, releasing, losing clearance or changing revision invalidates travel', () => {
  for (const change of [{ route: 'elsewhere' }, { token: 'new' }, { linked: false }, { safe: false },
    { side: 'b' }, { revision: 1 }, { closed: true }]) {
    const { config, guests, door } = session();
    const guest = guests[0], traveller = door.consentFor(guest);
    traveller.answer(true);
    Object.assign(guest, change);
    if (change.closed) door.stop();
    config.time = 4000;
    assert.equal(traveller.cross(start, end), false);
  }
});

test('expiry during landing checks prevents the commit', () => {
  const { config, guests } = session();
  config.time = 63999;
  const traveller = passage({ ...config, clear: () => { config.time++; return true; } }).consentFor(guests[0]);
  traveller.answer(true);
  assert.equal(traveller.cross(start, end), false);
  assert.equal(guests[0].side, 'a');
});
