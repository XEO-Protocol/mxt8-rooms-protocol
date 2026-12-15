import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { Group, Matrix4, MeshBasicMaterial, PerspectiveCamera, Scene, Vector3, Vector4 } from 'three';
import { agreeOpening, endpoint } from '../portals/aperture.mjs';
import { clearHalfWidth, stepThrough } from '../portals/walkthrough.mjs';
import { createPreviewCrop } from '../portals/three/preview-crop.mjs';
import { cameraFrame, aimPortalCamera } from '../portals/three/paired-camera.mjs';
import { deepSpace, doorGlow } from '../portals/three/bubble-styles.mjs';
import { bubble } from '../portals/three/bubble.mjs';
import { mountDoor } from '../portals/three/renderer.mjs';
import { createRadView } from '../portals/three/rad-view.mjs';

const load = name => JSON.parse(readFileSync(new URL('../examples/apertures/' + name + '.json', import.meta.url)));
const a = load('arch'), b = load('studio');
const close = (x,y) => assert.ok(Math.abs(x - y) < 1e-8, x + ' differs from ' + y);
const point = (x,z,y=1.7) => ({ x, y, z, yaw: .4, pitch: -.2 });

test('negotiation is symmetric, uses both floors and preserves the native frame', () => {
  const ab = agreeOpening(a,b), ba = agreeOpening(b,a);
  assert.equal(ab.aperture.profile, 'vault');
  assert.deepEqual(ab.aperture, ba.aperture);
  assert.deepEqual(ab.destination, ba.source);
  assert.equal(ab.localFrame.height, 3);
  assert.equal(ab.source.y, 1.1);
  close(ab.aperture.corner, .682);
  close(clearHalfWidth(ab,1.7), .399198802394);
  assert.ok(Object.isFrozen(ab.localFrame) && Object.isFrozen(ab.aperture));
  const rect = agreeOpening(a, { ...b, profiles: ['rectangle'] });
  assert.equal(rect.aperture.corner, 0);
  close(clearHalfWidth(rect,1.7), .48);
});

test('walk across a raised, rotated landing and back with eye, pitch and overshoot intact', () => {
  const ab = agreeOpening(a,b), ba = agreeOpening(b,a);
  const arrival = stepThrough(point(.25,.15), point(.25,-.1), ab);
  close(arrival.x,4.1); close(arrival.z,2.25); close(arrival.y,3.7);
  close(arrival.yaw,.4+1.5*Math.PI); close(arrival.pitch,-.2);
  const home = stepThrough(arrival, { ...arrival, x: 3.85 }, ba);
  close(home.x,.25); close(home.z,.15); close(home.y,1.7);
  close(Math.cos(home.yaw),Math.cos(.4));
});

test('a shoulder under the curved rim blocks travel that would clear a rectangular door', () => {
  const ab = agreeOpening(a,b);
  const testStep = (x,pair) => stepThrough(point(x,.15),point(x,-.10), pair);
  assert.equal(testStep(.44,ab),null);
  assert.ok(testStep(.44,agreeOpening(a,{...b,profiles:['rectangle']})));
  assert.ok(testStep(.38,ab));
  assert.equal(stepThrough(point(0,.2,2.1),point(0,-.2,2.1),ab), null);
  assert.equal(stepThrough(point(1.1,.2),point(1.1,-.2),ab), null);
});

test('invalid, incompatible and executable offers cannot create an opening', () => {
  for (const value of [null, [a], { ...a, format:'mxt8-aperture/2' }, { ...a, url:'https://example.org' },
    { ...a, profiles:['vault','vault'] }, { ...a, profiles:['unknown'] }, { ...a, profiles:[] },
    { ...a, frame:{ ...a.frame, x: Infinity } }, { ...a, frame:{ ...a.frame, yaw:null } },
    { ...a, frame:{ ...a.frame, code:'arbitrary' } }, { ...a, frame:{ ...a.frame, width:0 } }])
    assert.throws(() => endpoint(value));
  assert.throws(() => agreeOpening({ ...a, profiles:['vault'] },{ ...b, profiles:['rectangle'] }));
  for (const body of [{radius:-1},{radius:.7},{eye:2.15},{head:NaN},{radius:.65,eye:1.9}])
    assert.throws(() => agreeOpening(a,b,body));
});

test('the CLI reports geometry offline and refuses a place descriptor as a measurement', () => {
  const check = file => spawnSync(process.execPath, ['bin/mxt8-aperture.mjs', 'examples/apertures/arch.json', file],
    { cwd:new URL('../',import.meta.url), encoding:'utf8' });
  const good = check('examples/apertures/studio.json');
  assert.equal(good.status,0);
  close(JSON.parse(good.stdout).clearLane,.798397604788);
  const bad = check('examples/game-world.json');
  assert.equal(bad.status,1);
  assert.equal(JSON.parse(bad.stderr).geometryCompatible,false);
});

test('off-axis crop preserves rays, oblique clip depth and inverse projection at both aspect ratios', () => {
  const ab = agreeOpening(a,b);
  const crop = createPreviewCrop();
  for (const [w,h] of [[390,844],[844,390],[1152,720]]) {
    const eye = new PerspectiveCamera(64,w/h,.012,60), remote = new PerspectiveCamera();
    eye.position.set(.82,1.7,4.25);
    eye.lookAt(.24,1.3,0);
    eye.updateMatrixWorld();
    aimPortalCamera(eye, cameraFrame(ab.source), cameraFrame(ab.destination), remote);
    const bounds = crop(eye, ab.source,w,h);
    assert.ok(bounds.width*bounds.height < w*h);
    const uniform = { value:new Vector4() };
    bounds.bind(uniform);
    const [x,y,dx,dy] = uniform.value.toArray();
    for (const pos of [new Vector3(0,0,0),new Vector3(.69,2.18,0),new Vector3(-.69,.2,0)]) {
      const v = pos.project(eye);
      assert.ok(v.x*.5+.5 >= x && v.x*.5+.5 <= x+dx && v.y*.5+.5 >= y && v.y*.5+.5 <= y+dy);
    }
    const p = new Vector3(5,3.5,2.04);
    const before = p.clone().project(remote);
    bounds.apply(remote);
    const after = p.clone().project(remote);
    close((after.x*.5+.5)*dx+x,before.x*.5+.5);
    close((after.y*.5+.5)*dy+y,before.y*.5+.5);
    close(before.z,after.z);
    close(p.distanceTo(after.unproject(remote)),0);
    const identity = new Matrix4().multiplyMatrices(remote.projectionMatrix,remote.projectionMatrixInverse);
    identity.elements.forEach((v,i) => close(v,Number(i%5===0)));
  }
});

test('a hidden opening needs no capture and a near-plane straddle stays bounded', () => {
  const eye = new PerspectiveCamera(64,1,.01,50), crop = createPreviewCrop();
  const frame = agreeOpening(a,b).source;
  eye.position.set(0,1.7,-.3);
  eye.updateMatrixWorld();
  assert.equal(crop(eye,frame,400,400), null);
  eye.position.z = .03;
  eye.updateMatrixWorld();
  const cut = crop(eye,{ ...frame, yaw:.79 },400,400);
  assert.ok(cut.width > 0 && cut.width <= 400 && cut.height === 400);
  assert.equal(crop(eye,{ ...frame, x:4 },400,400),null);
});

test('the Bubble sheet spans the native frame, crops to the passage and honours reduced motion', () => {
  const scene = new Scene(), hinge = new Group(), pair = agreeOpening(a,b);
  const opts = { scene, hinge, pair, views:{ view:null } };
  const door = mountDoor({ ...opts, style:bubble });
  const u = door.effect.material.uniforms;
  assert.equal(door.sheet.geometry.parameters.width,3.2);
  assert.equal(door.opening.width,1.4);
  close(u.passage.value.x,.7); close(u.corner.value,.682);
  door.update(1,.08,false);
  assert.equal(u.time.value,0);
  door.update(1,.08,true);
  assert.ok(u.time.value>0);
  door.dispose();
  assert.equal(scene.children.length,0);
  assert.throws(() => mountDoor({ ...opts, style:()=>({material:new MeshBasicMaterial()}) }), /masks/);
});

test('Deep space respects either opening, freezes the rim and leaves the view owned by the renderer', () => {
  for (const pair of [agreeOpening(a, b), agreeOpening(b, a)]) {
    const scene = new Scene(), hinge = new Group();
    const view = { dispose() { assert.fail('host owns the texture'); } };
    const door = mountDoor({ scene, hinge, pair, views: { view }, style: deepSpace });
    const u = door.effect.material.uniforms;
    assert.equal(door.sheet.geometry.parameters.width, pair.localFrame.width);
    assert.deepEqual(u.halfSize.value.toArray(), [pair.aperture.width / 2, pair.aperture.height / 2]);
    assert.equal(u.floorOffset.value, pair.localFrame.height / 2);
    assert.equal(u.corner.value, pair.aperture.corner);
    assert.deepEqual(u.viewRect.value.toArray(), [0, 0, 1, 1]);
    assert.equal(u.view.value, view);
    door.update(1, .05, true);
    const phase = u.phase.value;
    assert.ok(phase > 0 && door.effect.bloom() > 0);
    door.update(1, .05, false);
    assert.equal(u.phase.value, phase);
    assert.equal(u.reveal.value, 1);
    door.update(0, .05, false);
    assert.equal(u.reveal.value, 0);
    assert.equal(door.effect.bloom(), 0);
    door.dispose();
    assert.equal(scene.children.length, 0);
  }
});

test('White glow fits the smaller rectangle with or without a physical door', () => {
  const narrow = { ...b, profiles: ['rectangle'] };
  for (const pair of [agreeOpening(a, narrow), agreeOpening(narrow, a)]) {
    const scene = new Scene();
    const door = mountDoor({ scene, pair, views: { view: null }, style: doorGlow });
    const u = door.effect.material.uniforms;
    assert.equal(door.opening.width, narrow.frame.width);
    assert.equal(door.opening.height, narrow.frame.height);
    assert.equal(door.opening.y - door.opening.height / 2, pair.localFrame.y - pair.localFrame.height / 2);
    assert.equal(u.corner.value, 0);
    assert.equal(door.sheet.geometry.parameters.width, pair.localFrame.width);
    door.update(1, .04, true);
    assert.ok(door.sheet.visible);
    door.update(1, .04, false);
    close(u.phase.value, .04);
    door.update(0, .04, false);
    assert.equal(door.sheet.visible, false);
    door.dispose();
    assert.deepEqual(scene.children, []);
  }
});

test('scan adapter rejects a descriptor URL, waits for a first draw and releases a pending view', async t => {
  const original = globalThis.location;
  globalThis.location = new URL('https://example.org/studio/');
  t.after(() => { if (original) globalThis.location = original; else delete globalThis.location; });
  for (const url of ['https://elsewhere.example/scan.rad','./script.js','data:text/plain,scan.rad','https://user@example.org/scan.rad'])
    assert.throws(() => createRadView({ url }), /trusted local/);
  const scene = new Scene();
  const library = {
    RadStreamScheduler: class {
      group = new Group();
      firstRenderable = new Promise(() => {});
      addSource() {} setCamera() {} setResolutionFromRenderer() {} update() {} dispose() {}
    },
    GaussianSplatRenderer: class extends Group { dispose() {} },
  };
  const view = createRadView({ url:'./room.rad', library, renderer:{render(){}}, scene });
  const tick = globalThis.requestAnimationFrame, cancel = globalThis.cancelAnimationFrame;
  t.after(() => {
    if (tick) globalThis.requestAnimationFrame = tick; else delete globalThis.requestAnimationFrame;
    if (cancel) globalThis.cancelAnimationFrame = cancel; else delete globalThis.cancelAnimationFrame;
  });
  globalThis.requestAnimationFrame = () => 1;
  globalThis.cancelAnimationFrame = () => {};
  const pending = view.prepare({});
  view.dispose();
  await assert.rejects(pending,/released/);
  assert.equal(scene.children.length,0);
});

test('sidestepping keeps one preview allocation while the screen crop follows the door', () => {
  const eye = new PerspectiveCamera(61, 780/962, .01, 50);
  const fit = createPreviewCrop();
  const door = { x:0, y:1.2, z:0, yaw:0, width:1.51, height:2.4 };
  const sizes = new Set(), positions = new Set();
  for (let i=0; i<=72; i++) {
    eye.position.set((i-36)/36,1.7,6.95);
    eye.updateMatrixWorld();
    const rect = fit(eye,door,780,962);
    sizes.add(rect.width+'x'+rect.height);
    positions.add(rect.x);
    for (const edge of [-1,1]) {
      const u = new Vector3(edge*door.width/2,door.y,door.z).project(eye).x*.5+.5;
      assert.ok(u >= rect.x && u <= rect.x+rect.w);
    }
  }
  assert.equal(sizes.size,1);
  assert.ok(positions.size>50);
  const rotated = fit(eye,door,440,330);
  assert.ok(rotated.width<=440 && rotated.height<=330);
});
