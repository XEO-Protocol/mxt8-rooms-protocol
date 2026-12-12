import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DepartureDoor } from '../portals/doorway.mjs';
import { crossing, localPoint, throughPose, worldPoint } from '../portals/portal-math.mjs';
import { portalSequence } from '../portals/portal-sequence.mjs';
import { advanceEnergyPhase, energyState } from '../portals/three/portal-energy-state.mjs';
import { advanceGreenPhase, greenPortalState } from '../portals/three/garage-portal-style.mjs';
import { Group, MeshBasicMaterial, Scene } from 'three';
import { mountDoor } from '../portals/three/renderer.mjs';

const gallery = JSON.parse(readFileSync(new URL('../examples/rileys-room-32.json', import.meta.url)));
const frame = { x: 1, y: 1.1, z: -3, yaw: Math.PI / 2, width: 1.2, height: 2.2 };
const taller = { x: -2, y: 3.5, z: 3, yaw: -Math.PI / 4, width: 1.8, height: 3 };
const closeTo = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} differs from ${b}`);

test('a single door reverses on the same four-second timeline and locks its target from the first click', () => {
  const door = new DepartureDoor();
  assert.throws(() => door.open(), /destination/);
  door.connectScene('garage');
  door.open();
  assert.throws(() => door.connectExternal(gallery), /Close/);
  assert.equal(door.step(2), 0.5);
  assert.equal(door.ready, false);
  door.close();
  assert.equal(door.step(1), 0.25);
  assert.throws(() => door.connectScene('summer'), /Close/);
  door.open();
  door.step(3);
  assert.equal(door.ready, true);
  assert.equal(door.visitURL, null);
  door.close();
  door.step(4);
  assert.equal(door.closed, true);
  door.connectExternal(gallery);
  assert.equal(door.destination.title, 'Room 32');
  door.disconnect();
  assert.equal(door.destination, null);
  assert.throws(() => door.open(), /destination/);
});

test('a validated link is offered only after opening and removed immediately on close', () => {
  const door = new DepartureDoor();
  const input = structuredClone(gallery);
  door.connectExternal(input);
  input.launch.url = 'https://example.org/';
  assert.equal(door.visitURL, null);
  door.open();
  door.step(3.99);
  assert.equal(door.visitURL, null);
  door.step(1);
  assert.equal(door.visitURL, gallery.launch.url);
  door.close();
  assert.equal(door.visitURL, null);
  assert.equal(door.ready, false);
  door.step(4);
  door.connectScene('garage');
  door.open(); door.step(4);
  assert.equal(door.visitURL, null);
});

test('a door opens the root page for a bare HTTPS origin and leaves the descriptor unchanged', () => {
  const door = new DepartureDoor();
  const input = structuredClone(gallery);
  input.launch.url = 'https://shop.example.org';
  door.connectExternal(input);
  door.open();
  door.step(0, true);
  assert.equal(door.visitURL, 'https://shop.example.org/');
  assert.equal(input.launch.url, 'https://shop.example.org');
});

test('reduced motion jumps to a stable endpoint and both original effects hold their circulation', () => {
  const door = new DepartureDoor();
  door.connectScene('other');
  door.open();
  assert.equal(door.step(0, true), 1);
  const settled = energyState(door.progress);
  assert.equal(advanceEnergyPhase(2, 1, settled, false), 2);
  assert.equal(advanceGreenPhase(2, 1, false), 2);
  assert.ok(greenPortalState(settled).light > 0);
  door.close();
  assert.equal(door.step(0, true), 0);
  assert.equal(greenPortalState(energyState(0)).light, 0);
  assert.throws(() => door.step(NaN), RangeError);
});

test('opening phases share one reversible clock', () => {
  for (const [progress, phase] of [[0, 'sealed'], [.1, 'door'], [.3, 'light'], [.4, 'igniting'],
    [.5, 'expanding'], [.95, 'settling'], [1, 'open']]) assert.equal(portalSequence(progress).phase, phase);
  assert.equal(portalSequence(.28).door, 1);
  assert.equal(portalSequence(.44).reveal, 0);
  assert.equal(portalSequence(.90).reveal, 1);
  assert.equal(portalSequence(1).settled, 1);
});

test('a rejected descriptor preserves the current target and cannot supply a style or handoff', () => {
  const door = new DepartureDoor();
  door.connectScene('garage');
  for (const descriptor of [
    { ...gallery, launch: { mode: 'external-web', url: 'http://example.org/' } },
    { ...gallery, style: 'https://example.org/style.mjs' },
    { ...gallery, capabilities: [{ id: 'org.example.special', major: 1, required: true }] },
  ]) assert.throws(() => door.connectExternal(descriptor));
  assert.deepEqual(door.destination, { kind: 'scene', key: 'garage' });
});

test('movement must cross the plane toward the destination within both openings', () => {
  const narrow = { ...frame, width: 0.8, height: 1.8 };
  const segment = (x, y, from, to) => [from, to].map(z => worldPoint({ x, y, z }, frame));
  closeTo(crossing(...segment(0, .35, 1, -2), frame, narrow).t, 1 / 3);
  assert.equal(crossing(...segment(.3, .35, 1, -2), frame, narrow), null);
  assert.equal(crossing(...segment(0, .8, 1, -2), frame, narrow), null);
  assert.equal(crossing(...segment(0, .35, -1, 2), frame, narrow), null);
  assert.equal(crossing(...segment(0, .35, 2, 1), frame, narrow), null);
});

test('rotated and elevated paired frames preserve floor-relative eye height and heading on return', () => {
  const start = { ...worldPoint({ x: .12, y: .42, z: -.06 }, frame), yaw: .25 };
  const arrived = throughPose(start, frame, taller);
  const local = localPoint(arrived, taller);
  closeTo(local.x, -.12); closeTo(local.z, .06);
  closeTo(arrived.y - (taller.y - taller.height / 2), start.y - (frame.y - frame.height / 2));
  const back = throughPose(arrived, taller, frame);
  for (const key of ['x', 'y', 'z']) closeTo(back[key], start[key]);
  closeTo(Math.cos(back.yaw), Math.cos(start.yaw)); closeTo(Math.sin(back.yaw), Math.sin(start.yaw));
});

test('a custom style mounts on an existing hinge and releases its resources without owning the host scene', () => {
  const scene = new Scene(), hinge = new Group();
  hinge.rotation.y = .3;
  scene.add(hinge);
  const frames = [], material = new MeshBasicMaterial();
  let materialDisposed = false, styleDisposed = false;
  material.addEventListener('dispose', () => { materialDisposed = true; });
  const exit = mountDoor({ scene, hinge, frame, swing: -.8, views: { view: 'local texture' },
    style(options) {
      assert.equal(options.scene, scene); assert.equal(options.view, 'local texture');
      return { material, update(state, seconds, motion) { frames.push([state.phase, seconds, motion]); },
        dispose() { styleDisposed = true; } };
    } });
  assert.equal(exit.sheet.visible, false);
  exit.update(1, 0, false);
  assert.deepEqual(frames, [['open', 0, false]]);
  closeTo(hinge.rotation.y, -.5);
  assert.equal(exit.sheet.visible, true);
  exit.dispose();
  assert.deepEqual(scene.children, [hinge]);
  closeTo(hinge.rotation.y, .3);
  assert.equal(materialDisposed && styleDisposed, true);
});
