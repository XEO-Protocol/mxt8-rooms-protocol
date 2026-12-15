import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { profile, capability, parseProfile, binding, changedBindings, defaults } from '../controls/profile.mjs';
import { primary, activate, createInput, createJump } from '../controls/input.mjs';
import { externalLinkError, negotiateCapabilities } from '../runtime/descriptor.mjs';

const pad = (buttons = [], axes = [], index = 0) => ({
  mapping: 'standard', index, axes, buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: buttons.includes(i) })),
});
const target = { distance: 1, reach: 2, facing: true, visible: true, state: 'ready', id: 'summer:9' };

test('controls do not gate direct doors, even on a client with no adapter', () => {
  const game = JSON.parse(readFileSync(new URL('../examples/game-world.json', import.meta.url)));
  assert.deepEqual(game.capabilities, [capability]);
  assert.equal(externalLinkError(game), null);
  assert.deepEqual(negotiateCapabilities(game, []).ignoredOptional, [capability.id]);
  assert.deepEqual(negotiateCapabilities(game, [capability]).accepted, [capability.id]);
});

test('world bindings swap, the visitor wins, labels follow, and the profile round trips', () => {
  const world = { pad: { primary: 2 }, keys: { jump: 'KeyE' } };
  const mapping = profile(world);
  assert.equal(mapping.pad.collection, 0);
  assert.equal(mapping.keys.interact, 'Space');
  const saved = profile(world, { pad: { primary: 1 }, labels: 'playstation', keys: { jump: 'KeyJ' } });
  assert.equal(binding(saved, 'pad', 'primary'), 'Circle');
  assert.equal(binding(saved, 'pad', 'back'), 'Square');
  assert.equal(binding(saved, 'keys', 'jump'), 'J');
  assert.deepEqual(changedBindings(saved, mapping).map(o => o.action), ['jump', 'primary', 'back']);
  assert.deepEqual(parseProfile(JSON.stringify(saved)), saved);
  assert.equal(defaults.pad.primary, 0);
  assert.equal(Object.isFrozen(saved.pad), true);
});

test('reject malformed, ambiguous or executable preferences and leave defaults alone', () => {
  for (const bad of [{ sprint: 'auto' }, { vibration: 1 }, { pad: { menu: 12 } },
    { keys: { left: 'KeyM', jump: 'KeyM' } }, { pad: { menu: 'X' } }, { keys: null },
    { deadzone: NaN }, { sensitivity: .01 }, { labels: '__proto__' }, { id: 'visitor' },
    { version: '2' }, { pad: { install: 1 } }, { keys: { jump: 'https://example.org/' } }]) {
    assert.throws(() => profile(bad));
  }
  for (const text of ['{}', '{"version":"mxt8-controls/1","__proto__":{}}',
    '{"version":"mxt8-controls/1","pad":{"back":0,"\\u0062ack":1}}', ' '.repeat(4097)]) {
    assert.throws(() => parseProfile(text));
  }
});

test('the exact visible prompt wins and changed or blocked targets consume the press', () => {
  const prompt = primary({ target });
  assert.equal(activate(prompt, { target }).action, 'cross');
  for (const changes of [{ facing: false }, { visible: false }, { distance: 2.01 }, { distance: -1 }, { distance: Infinity }]) {
    const ctx = { target: { ...target, ...changes } };
    assert.equal(primary(ctx).action, 'jump');
    assert.equal(activate(prompt, ctx), null);
  }
  assert.equal(primary({ target, menu: 'menu' }).action, 'select');
  assert.equal(primary({ target, paused: true }).action, null);
  assert.equal(primary({ canJump: false }).action, null);
  assert.equal(activate(prompt, { target: { ...target, id: 'different' } }), null);
  for (const [state, action] of [['closed','choose'], ['opening',null], ['expired',null], ['blocked',null],
    ['object','interact'], ['link','review']]) {
    const ctx = { target: { ...target, state } };
    assert.equal(primary(ctx).action, action);
    assert.equal(activate(prompt, ctx), null);
  }
  assert.equal(activate(undefined, {}), null);
  assert.equal(activate(null, {}), null);
  assert.equal(activate(primary(), {}, 'interact'), null);
  assert.equal(activate(prompt, { target }, 'jump').action, 'jump');
  assert.equal(activate(prompt, { target, canJump: false }, 'jump'), null);
  assert.equal(activate(prompt, { target, grounded: false }), null);
});

test('once per press across context changes, focus loss, disconnect, controller swap and reconnect', () => {
  const input = createInput();
  const held = { pad: pad([0]) }, neutral = { pad: pad() };
  assert.deepEqual(input.sample(held).presses, []);
  input.sample(neutral);
  assert.deepEqual(input.sample(held).presses, ['primary']);
  assert.deepEqual(input.sample({ ...held, menu: true }).presses, []);
  for (const transition of [{ ...held, focus: false }, {}, { pad: pad([0], [], 1) }]) {
    assert.deepEqual(input.sample(transition).presses, []);
    assert.deepEqual(input.sample(held).presses, []);
    input.sample(neutral);
    assert.deepEqual(input.sample(held).presses, ['primary']);
  }
  assert.deepEqual(input.sample({ pad: { ...pad([0]), mapping: '' } }).presses, []);
});

test('sticks, touch, keys, D-pad, dead zone and sprint use the same movement units', () => {
  const input = createInput();
  input.sample({ pad: pad() });
  assert.deepEqual(input.sample({ pad: pad([12], [.08, 0]) }).move, [0,-1]);
  const frame = input.sample({ pad: pad([7], [1,1]), look: [1,0] });
  assert.equal(frame.sprint, true);
  assert.ok(Math.abs(Math.hypot(...frame.move) - 1) < 1e-9);
  assert.deepEqual(frame.look, [1,0]);
  input.sample({ pad: pad([10]) });
  assert.equal(input.sample({ pad: pad() }).sprint, true);
  assert.equal(input.sample({ pad: pad([10]) }).sprint, false);
  assert.equal(input.sample({ pad: pad([4]) }).sprint, true);
  const left = createInput(profile({ leftHanded: true, invertY: true, sensitivity: 1.5 }));
  left.sample({ pad: pad() });
  const swapped = left.sample({ pad: pad([], [0,1,1,0]) });
  assert.deepEqual(swapped.move, [1,0]);
  assert.deepEqual(swapped.look, [0,-1.5]);
  const keys = new Set(['KeyW','ShiftLeft']);
  assert.equal(createInput().sample({keys}).sprint, true);
  assert.deepEqual(createInput().sample({keys}).move, [0,-1]);
  assert.deepEqual(createInput().sample({move: [0,-1]}).move, [0,-1]);
  assert.deepEqual(createInput().sample({keys, menu: true}).move, [0,0]);
});

test('a sprint jump has one takeoff, respects clearance and ends on the floor', () => {
  const jump = createJump();
  assert.equal(jump.start(-.1), false);
  assert.ok(jump.start(.15));
  assert.equal(jump.start(.15), false);
  const heights = Array.from({length: 30}, () => jump.step(1 / 60));
  assert.ok(Math.max(...heights) > .14 && Math.max(...heights) <= .15);
  assert.equal(heights.at(-1), 0);
  assert.ok(jump.grounded && jump.start(2));
  assert.throws(() => jump.step(-1));
  assert.equal(jump.step(1), 0);
});
