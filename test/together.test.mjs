import test from 'node:test';
import assert from 'node:assert/strict';
import { createBodies } from '../examples/visits/bodies.mjs';
import { createLane } from '../examples/visits/together.mjs';
import { fixtureLook as look } from '../examples/visits/hosts.mjs';

function join(a, b) {
  assert.ok(a.invite(b.id));
  const offer = b.view().offer;
  assert.equal(offer.lead, a.id);
  assert.ok(b.answer(offer.id, true));
  assert.ok(!b.answer(offer.id, true));
}
function settle(lane, narrow = false) {
  for (let i = 0; i < 25; i++) lane.step(.1, narrow);
}

test('only the invited visitor can take a nearby hand, consent expires and blocking ends contact', () => {
  let time = 0;
  const lane = createLane({ now: () => time });
  const a = lane.connect(), b = lane.connect(), c = lane.connect({ z: 3 });
  assert.equal(a.invite(c.id), false);
  assert.ok(a.invite(b.id));
  const offer = b.view().offer;
  assert.equal(c.view().offer, null);
  assert.equal(c.answer(offer.id, true), false);
  assert.equal(b.answer(offer.id, false), false);
  assert.equal(b.answer(offer.id, true), false);
  assert.ok(a.invite(b.id));
  const expired = b.view().offer;
  time = expired.until;
  assert.equal(b.answer(expired.id, true), false);
  join(a, b);
  b.block(a.id);
  assert.equal(a.invite(b.id), false);
  assert.equal(b.invite(a.id), false);
  assert.deepEqual(a.view().bodies.map(p => p.slot), [-1,-1,-1]);
});

test('pair stays linked at the sill, stops together at obstacles and either can release', () => {
  const lane = createLane({ clear: (_, end) => end.x < 1.1 });
  const a = lane.connect({ look }), b = lane.connect({ look }), observer = lane.connect({ z: -2 });
  join(a, b);
  settle(lane);
  assert.deepEqual(a.view(), b.view());
  assert.deepEqual(observer.view(), a.view());
  const pair = a.view().bodies;
  assert.equal(pair[0].hand, 'leftHand');
  assert.equal(pair[1].hand, 'rightHand');
  assert.equal(pair[0].x + .47, pair[1].x - .47);
  assert.equal(b.steer(0,1), false);
  assert.equal(a.steer(1,0), true);
  lane.step(.1);
  assert.deepEqual(a.view().bodies, pair);
  settle(lane, true);
  assert.deepEqual(a.view().bodies.map(p => p.hand), [null,null,null]);
  assert.equal(b.steer(0,1), false);
  settle(lane);
  assert.deepEqual(a.view().bodies, pair);
  a.letGo();
  assert.ok(b.steer(0,1));
  join(a, b);
  b.letGo();
  assert.ok(b.steer(0,1));
});

test('2 → 3 → 5 → 2 → 1 retains one body each, closes gaps at walking speed and restores looks', () => {
  const lane = createLane();
  const [a,b,c,d,e] = Array.from({ length: 5 }, (_, i) => lane.connect({ look, light: i % 2 ? 'orbit' : 'pearl' }));
  const bodies = () => a.view().bodies;
  join(a,b);
  settle(lane);
  assert.equal(bodies()[1].look.kind,'figure');
  join(a,c);
  assert.equal(bodies()[1].light,'orbit');
  assert.equal(bodies()[2].light,'pearl');
  join(a,d);
  join(a,e);
  settle(lane);
  assert.equal(new Set(bodies().map(p => p.id)).size, 5);
  assert.deepEqual(bodies().map(p => p.look.kind), ['figure','light','light','light','light']);
  assert.ok(bodies().every(p => p.look.tint === look.tint));
  assert.equal(e.steer(1,0), false);
  assert.ok(a.steer(0,1));
  lane.step(.1);
  const before = bodies()[3];
  c.letGo();
  assert.equal(bodies()[2].look.kind, 'figure');
  assert.equal(bodies()[3].slot, 2);
  assert.equal(bodies()[3].z, before.z);
  lane.step(.1);
  assert.ok(Math.abs(bodies()[3].z - before.z) <= .20001);
  d.letGo();
  e.letGo();
  settle(lane);
  assert.deepEqual(bodies().map(p => p.look.kind), Array(5).fill('figure'));
  assert.equal(bodies()[1].hand,'rightHand');
  b.letGo();
  assert.ok(bodies().every(p => p.hand === null && p.slot < 0));
});

test('a light can lead, an absent leader releases all followers and cannot send more movement', () => {
  const lane = createLane();
  const a = lane.connect(), b = lane.connect({ look }), c = lane.connect();
  join(a,b);
  join(a,c);
  assert.equal(a.view().bodies.every(p => p.look.kind === 'light'), true);
  a.disconnect();
  assert.equal(a.view(), null);
  assert.equal(a.steer(1,0), false);
  assert.ok(b.steer(1,0));
  assert.deepEqual(c.view().bodies.map(p => p.slot), [-1,-1]);
  assert.equal(c.view().bodies[0].look.kind,'figure');
});

test('release full rigs before replacing them and dispose every departing body', () => {
  const lane = createLane();
  const [a,b,c] = Array.from({ length: 3 }, () => lane.connect({ look }));
  const roots = new Set();
  let disposed = 0;
  function body(kind) {
    const root = { kind, position: { set() {} } };
    return { root, update() {}, dispose() { assert.ok(roots.delete(root)); disposed++; } };
  }
  const rig = createBodies({ avatar: () => body('figure'), light: () => body('light'), attach: root => roots.add(root) });
  const paint = () => rig.render(a.view().bodies, 0, false);
  join(a,b);
  paint();
  assert.equal(roots.size, 3);
  join(a,c);
  paint();
  paint();
  assert.equal(disposed, 2);
  assert.deepEqual([...roots].map(r => r.kind), ['figure','light','light']);
  c.disconnect();
  paint();
  assert.equal(disposed, 4);
  assert.deepEqual([...roots].map(r => r.kind), ['figure','figure']);
  assert.throws(() => rig.render([a.view().bodies[0],a.view().bodies[0]], 0));
  rig.dispose();
  assert.equal(roots.size, 0);
  assert.equal(disposed, 6);
});

test('a right-angle turn follows the lead path with bounded movement on stops and reversal', () => {
  const lane = createLane();
  const [a,b,c] = Array.from({ length: 3 }, () => lane.connect({ look }));
  join(a,b);
  join(a,c);
  settle(lane);
  function move(x,z,steps) {
    for (let i=0; i<steps; i++) {
      const before = a.view().bodies;
      a.steer(x,z);
      lane.step(.1);
      for (const [i, p] of a.view().bodies.entries()) {
        assert.ok(Math.hypot(p.x-before[i].x, p.z-before[i].z) <= .20001);
      }
    }
  }
  move(0,1,8);
  move(1,0,3);
  let [,first,last] = a.view().bodies;
  assert.equal(first.x, 0);
  assert.equal(last.x, 0);
  move(1,0,4);
  [,first,last] = a.view().bodies;
  assert.ok(first.x > .6 && Math.abs(first.z - 1.6) < 1e-6);
  assert.equal(last.x, 0);
  const stopped = a.view();
  move(0,0,8);
  for (const [i, p] of a.view().bodies.entries()) {
    assert.ok(Math.hypot(p.x-stopped.bodies[i].x, p.z-stopped.bodies[i].z) < 1e-8);
  }
  move(-1,0,4);
});

test('SDK selections keep Orbit and their tint through a pair, a line, the sill and release', () => {
  const lane = createLane();
  const honey = {version:look.version,kind:'light',tint:'#ffb43d'};
  const a = lane.connect({look}), b = lane.connect({look:honey,style:'orbit'}), c = lane.connect({look,style:'orbit'});
  const bodies = () => a.view().bodies;
  join(a,b);
  for (const narrow of [false, true, false]) {
    settle(lane,narrow);
    assert.equal(bodies()[1].light,'orbit');
    assert.deepEqual(bodies()[1].look,honey);
  }
  join(a,c);
  settle(lane);
  assert.deepEqual(bodies().map(p=>p.light),[null,'orbit','orbit']);
  b.letGo();
  settle(lane);
  assert.equal(bodies()[1].light,'orbit');
  assert.deepEqual(bodies()[2].look,look);
  assert.equal(bodies()[2].light,null);
  c.letGo();
  assert.equal(bodies().length,3);
});
