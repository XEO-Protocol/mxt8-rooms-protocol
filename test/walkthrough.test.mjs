import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { DepartureDoor } from '../portals/doorway.mjs';
import { worldPoint, localPoint, throughPose } from '../portals/portal-math.mjs';
import { pairOpenings, stepThrough, openingWindow, canCross } from '../portals/walkthrough.mjs';
import { cameraFrame, aimPortalCamera } from '../portals/three/paired-camera.mjs';
import { validateDescriptor, externalLinkError } from '../runtime/descriptor.mjs';

const arch = { x: 5, y: 2.2, z: -9, yaw: .65, width: 3.4, height: 4.4 };
const room = { x: -2, y: 4.05, z: 2, yaw: Math.PI / 2, width: .9, height: 2.1 };
const pose = (x, z, y = 1.7) => ({
  ...worldPoint({ x, y: y - arch.height / 2, z }, arch), yaw: arch.yaw + .1, pitch: -.21,
});
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, [a,b].join(' differs from '));

test('an unequal pair keeps its floors, building scale, look and signed distance both ways', () => {
  const pair = pairOpenings(arch, room);
  near(pair.source.y, 1.05);
  near(pair.destination.y, 4.05);
  near(pair.source.width, .9);
  near(pair.source.height, 2.1);
  assert.equal(arch.width, 3.4);
  const a = pose(.08, .16), b = pose(.14, -.13);
  const c = stepThrough(a, b, pair);
  near(c.y, 4.7);
  near(c.pitch, b.pitch);
  near(localPoint(c, room).x, -.14);
  near(localPoint(c, room).z, .13);
  const d = stepThrough(c, throughPose(a, arch, room), pairOpenings(room, arch));
  for (const key of ['x','y','z','pitch']) near(a[key], d[key]);
  near(Math.cos(d.yaw - a.yaw), 1);
});

test('swept crossing rejects the jamb, high eye, invalid inputs and wrong side', () => {
  const pair = pairOpenings(arch, room);
  for (const [a,b] of [[pose(.24,.9),pose(.24,-.2)], [pose(0,.1,2.2),pose(0,-.1,2.2)],
    [pose(0,-.5),pose(0,.5)], [pose(0,.5),pose(0,.1)], [null,pose(0,-.2)],
    [pose(0,.4),{...pose(0,-.2),yaw:NaN}]]) assert.equal(stepThrough(a,b,pair),null);
  assert.ok(stepThrough(pose(-.8,1),pose(.8,-1),pair));
  assert.throws(() => pairOpenings(arch,{...room, width:.44}), RangeError);
  assert.throws(() => pairOpenings(arch,{...room, y:Infinity}), TypeError);
  assert.throws(() => pairOpenings(arch,room,-1), RangeError);
});

test('live off-axis camera and locomotion agree, and clip the back of the destination wall', () => {
  const {source,destination} = pairOpenings(arch, room);
  const c = new PerspectiveCamera(67, .48, .02, 300), view = new PerspectiveCamera();
  const p = pose(.17,1.1);
  c.position.set(p.x,p.y,p.z);
  c.rotation.set(p.pitch,p.yaw,0,'YXZ');
  c.updateMatrixWorld();
  aimPortalCamera(c,cameraFrame(source),cameraFrame(destination),view);
  const mapped = throughPose(p,source,destination);
  for (const k of ['x','y','z']) near(view.position[k],mapped[k]);
  const look = c.getWorldDirection(new Vector3()).applyAxisAngle(new Vector3(0,1,0),destination.yaw+Math.PI-source.yaw);
  near(look.dot(view.getWorldDirection(new Vector3())),1);
  const project = z => new Vector3().copy(worldPoint({x:0,y:0,z},destination)).project(view);
  near(project(0).z,-1);
  assert.ok(project(-.04).z < -1);
  assert.ok(project(.04).z > -1);
});

test('one admission window for the pair, no close or retarget on repeated crossing', () => {
  const door = new DepartureDoor();
  const window = openingWindow(100);
  door.connectScene('b','a');
  assert.throws(() => door.reverseScene());
  door.open();
  assert.equal(canCross(window,4099),false);
  door.step(4);
  for (const [now,key] of [[4100,'a'],[32500,'b'],[64099,'a']]) {
    assert.ok(canCross(window,now));
    door.reverseScene();
    assert.equal(door.destination.key,key);
    assert.equal(door.progress,1);
    assert.throws(()=>door.connectScene('c','d'));
  }
  assert.equal(canCross(window,64100),false);
  assert.equal(canCross(null,6200),false);
  assert.throws(()=>openingWindow(10,4000,-1));
  door.close();
  assert.throws(()=>door.reverseScene());
  door.step(4);
  door.connectScene('unpaired');
  door.open(); door.step(4);
  assert.throws(()=>door.reverseScene());
});

test('an optional walkthrough declaration retains the ordinary HTTPS path and grants no scene access', () => {
  const spec = { protocol: 'mxt8-rooms-connection/0.1-draft.1', slug:'two-studios', title:'Studios',
    kind:'experience', revision:'1', launch:{mode:'external-web',url:'https://example.org/studios'},
    capabilities:['org.mxt8.portal-render','org.mxt8.portal-walkthrough'].map(id=>({id,major:1,required:false})) };
  assert.ok(validateDescriptor(spec).ok);
  assert.ok(!externalLinkError(spec));
  const door = new DepartureDoor();
  door.connectExternal(spec);
  door.open(); door.step(4);
  assert.throws(()=>door.reverseScene());
  assert.equal(door.visitURL,spec.launch.url);
});
