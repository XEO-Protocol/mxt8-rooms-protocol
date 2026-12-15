import { deepSpace, doorGlow } from '../../portals/three/bubble-styles.mjs';
import { bubble } from '../../portals/three/bubble.mjs';
import * as THREE from 'three';
import { DepartureDoor } from '../../portals/doorway.mjs';
import { FORMAT, agreeOpening } from '../../portals/aperture.mjs';
import { pairOpenings, stepThrough, openingWindow, canCross } from '../../portals/walkthrough.mjs';
import { worldPoint, localPoint } from '../../portals/portal-math.mjs';
import { createPortalRenderer, mountDoor } from '../../portals/three/renderer.mjs';
import { summerLiquid, garageGreen } from '../../portals/three/styles.mjs';
import { copperRings } from './copper-rings.mjs';
import { createJump } from '../../controls/input.mjs';
import { connectControls } from './controls.mjs';
import { createStudio } from './studios.mjs';

const element = id => document.getElementById(id);
const canvas = document.querySelector('canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const graphics = createPortalRenderer(renderer);
const camera = new THREE.PerspectiveCamera(53, 1, 0.012, 32);
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const localStyles = { 'deep-space': deepSpace, 'door-glow': doorGlow, bubble, summer: summerLiquid, garage: garageGreen, copper: copperRings };
const params = new URLSearchParams(location.search);
const unequal = params.get('bubble') === '1';
// This opt-in example gives both studios rectangular doors with matching
// light. Changing a departure style in the menu only affects that studio.
const matched = params.get('effect') === 'door-glow';
let current = params.get('world') === 'garage' ? 'garage' : 'summer';
const worlds = {
  summer: { ...createStudio(false, unequal), name: 'Summer studio', style: 'summer' },
  garage: { ...createStudio(true), name: 'Garage studio', style: 'garage' },
};
if (unequal) {
  const offer = world => ({ format: FORMAT, profiles: matched ? ['rectangle'] : ['vault', 'rectangle'], frame: world.frame });
  for (const [a, b] of [[worlds.summer, worlds.garage], [worlds.garage, worlds.summer]]) {
    a.pair = agreeOpening(offer(a), offer(b), { eye: 1.4 });
    a.style = matched ? 'door-glow' : 'bubble';
  }
  // Only effects that respect the negotiated opening may use these doors.
  for (const option of element('style').options)
    option.disabled = !['bubble', 'deep-space', 'door-glow'].includes(option.value);
  element('sizes').href = '?';
  element('sizes').textContent = 'Try the original studio doors';
}
// An explicit example link can choose this installed effect for the
// departure only. The other studio keeps its own return style.
if (params.get('effect') === 'deep-space') worlds[current].style = 'deep-space';
if (matched && !unequal) worlds[current].style = 'door-glow';
function fitDoor(world, style) {
  world.surface?.dispose();
  world.style = style;
  world.surface = mountDoor({ ...world, style: localStyles[style], views: graphics.views });
}
for (const world of Object.values(worlds)) fitDoor(world, world.style);

// These descriptors live with the source. Selecting either destination makes no request to its site.
const rileyResponse = await fetch(new URL('../rileys-room-32.json', import.meta.url));
if (!rileyResponse.ok) throw new Error('The local Riley’s example descriptor could not load');
const external = {
  rileys: await rileyResponse.json(),
  shopify: { protocol: 'mxt8-rooms-connection/0.1-draft.1', slug: 'shopify-skate', title: 'Shopify Skate',
    kind: 'experience', revision: '1', launch: { mode: 'external-web', url: 'https://bfcm.shopify.com/skate' }, capabilities: [] },
};
const here = () => worlds[current];
const other = () => current === 'summer' ? 'garage' : 'summer';
const door = new DepartureDoor();
const destination = element('destination'), style = element('style'), toggle = element('toggle');
const walk = element('walk'), visit = element('visit'), status = element('status');
const address = element('address');
let travel = null;
let pose;
let lastStatus, lifetime, secondsLeft;
const counter = element('remaining');
const jump = createJump();
let height = 0, pitch = 0, revision = 0, inReach = false;
const controls = connectControls(canvas, context, act);

function context() {
  const local = localPoint(pose, here().frame);
  const delta = pose.yaw - here().frame.yaw;
  const distance = Math.hypot(local.x, local.z);
  inReach = distance <= (inReach ? 2.4 : 2.3);
  // The studio lane has clear sight. Check the actual walls in a furnished room.
  const facing = local.z > 0 && Math.abs(pitch) < .40 && Math.cos(delta) > .6 &&
    Math.abs(local.x - local.z * Math.tan(delta)) <= here().frame.width / 2;
  const state = !door.destination ? 'blocked' : door.closed ? 'closed' : door.visitURL ? 'link' :
    door.ready ? (canCross(lifetime, performance.now()) ? 'ready' : 'blocked') : door.opening ? 'opening' : 'blocked';
  return { paused: !!travel, grounded: jump.grounded, target: {
    id: current + ':' + revision, distance, reach: 2.4, facing: inReach && facing, visible: true, state,
  } };
}
function act(action, choice) {
  if (action === 'back') {
    if (travel) { travel = null; faceDoor(); }
    if (door.opening) close();
    return;
  }
  if (travel) return;
  if (action === 'jump') jump.start(here().frame.height - 1.65);
  else if (action === 'review' && door.visitURL) visit.focus();
  else if (action === 'cross') walk.click();
  else if (action === 'open' && door.closed) {
    destination.value = choice;
    choose();
    if (door.destination) toggle.click();
  }
}

function inFrame(z, frame) {
  return { ...worldPoint({ x: 0, y: 1.40 - frame.height/2, z }, frame), yaw: frame.yaw };
}
function setCamera() {
  camera.position.set(pose.x, pose.y + height, pose.z);
  camera.rotation.set(pitch, pose.yaw, 0, 'YXZ');
}
function faceDoor() {
  pose = inFrame(3.25, here().frame);
  setCamera();
}
function choose() {
  revision++;
  element('custom').hidden = destination.value !== 'custom';
  if (destination.value === 'custom') {
    // Normalize the ordinary trailing slash, then use exactly the same descriptor checks as any other link.
    const raw = address.value.trim();
    try {
      if (!/^https:\/\//i.test(raw) || /[\s\\]/u.test(raw)) throw new Error('Enter an HTTPS address');
      const url = new URL(raw);
      door.connectExternal({ protocol: 'mxt8-rooms-connection/0.1-draft.1', slug: 'custom-destination',
        title: url.hostname, kind: 'experience', revision: '1', launch: { mode: 'external-web', url: url.href }, capabilities: [] });
    } catch { door.disconnect(); }
    address.setAttribute('aria-invalid', String(!!raw && !door.destination));
  } else if (destination.value === 'paired') door.connectScene(other(), current);
  else door.connectExternal(external[destination.value]);
  sync();
}
function sync() {
  const target = door.destination, isExternal = target?.kind === 'external';
  const host = isExternal ? new URL(target.url).hostname : '';
  destination.options[0].textContent = worlds[other()].name;
  destination.disabled = address.disabled = !door.closed || !!travel;
  style.disabled = destination.disabled;
  style.value = here().style;
  element('world').textContent = here().name;
  toggle.textContent = door.opening ? 'Close door' : 'Open door';
  toggle.disabled = !!travel || !target;
  walk.hidden = target?.kind !== 'scene';
  walk.disabled = !door.ready || !!travel;
  visit.hidden = !isExternal;
  visit.setAttribute('aria-disabled', String(!door.visitURL));
  if (door.visitURL) {
    visit.href = door.visitURL;
    visit.textContent = `Visit ${host} ↗`;
  } else {
    visit.removeAttribute('href');
    visit.textContent = isExternal ? `Visit ${host} when open` : '';
  }
  const name = isExternal ? (target.title === host ? host : `${target.title} (${host})`) : worlds[other()].name;
  const detail = name + (isExternal ? '. The destination opens in a new tab.' : '.');
  const hint = travel ? 'Walking through the doorway…' : door.ready ? 'Door open to ' :
    door.opening ? 'Opening to ' : door.closed ? 'Door set to ' : 'Closing the door. ';
  const message = !target ? 'Enter a public HTTPS address without embedded credentials.' : travel ? hint : hint + detail;
  if (lastStatus !== message) { status.textContent = message; lastStatus = message; }
}
destination.onchange = choose;
address.oninput = choose;
style.onchange = () => {
  if (door.closed && style.selectedOptions[0]?.disabled === false && Object.hasOwn(localStyles, style.value))
    fitDoor(here(), style.value);
  sync();
};
function close() {
  lifetime = null;
  secondsLeft = undefined;
  counter.hidden = true;
  controls.reset();
  door.close();
  sync();
}
toggle.onclick = () => { if (door.opening) close(); else { door.open(); sync(); } };
walk.onclick = () => {
  if (jump.grounded && door.ready && door.destination.kind === 'scene' && !travel && canCross(lifetime, performance.now())) {
    controls.reset();
    pitch = 0;
    travel = { stage: 'depart', elapsed: 0, start: { ...pose } };
    sync();
  }
};

// The example has a straight, unobstructed lane. Real rooms must also
// validate the landing and the rest of the segment against their floor plan.
function walkLane(seconds, now, frame) {
  if (travel || frame.paused) return;
  const dt = Math.min(.1, seconds);
  height = jump.step(dt);
  pose.yaw -= frame.look[0] * dt * 2;
  pitch = THREE.MathUtils.clamp(pitch - frame.look[1] * dt * 1.5, -.95, .95);
  const f = here().frame;
  const speed = dt * (frame.sprint ? 6 : 2);
  const dz = frame.move[1] * speed;
  const dx = frame.move[0] * speed;
  const next = { ...pose, x: pose.x + dx * Math.cos(pose.yaw) + dz * Math.sin(pose.yaw),
    z: pose.z - dx * Math.sin(pose.yaw) + dz * Math.cos(pose.yaw) };
  const pair = here().pair ?? pairOpenings(f, worlds[other()].frame);
  const local = localPoint(next, f);
  const halfLane = pair.source.width / 2 - pair.radius;
  local.x = THREE.MathUtils.clamp(local.x, -halfLane, halfLane);
  local.z = Math.min(3.5, local.z);
  Object.assign(next, worldPoint(local, f));
  const passable = jump.grounded && door.destination?.kind === 'scene' && door.ready && canCross(lifetime, now);
  const mapped = passable && stepThrough(pose, next, pair);
  if (mapped) {
    current = door.destination.key;
    door.reverseScene();
    pose = mapped;
    if (local.z > -.003) Object.assign(pose, worldPoint({ ...localPoint(pose, here().frame), z: .003 }, here().frame));
    sync();
  } else {
    const minimum = passable ? .003 : Math.min(.22, localPoint(pose, f).z);
    if (local.z < minimum) Object.assign(next, worldPoint({ ...local, z: minimum }, f));
    pose = next;
  }
  setCamera();
}

function move(seconds, reduced) {
  if (!travel) return;
  const previous = pose;
  travel.elapsed += seconds;
  const t = reduced ? 1 : Math.min(1, travel.elapsed / 0.85);
  const eased = t * t * (3 - 2 * t);
  if (travel.stage === 'depart') {
    const targetWorld = worlds[door.destination.key];
    const end = inFrame(-0.10, here().frame);
    end.yaw = travel.start.yaw + Math.atan2(Math.sin(end.yaw - travel.start.yaw),
      Math.cos(end.yaw - travel.start.yaw)) * eased;
    for (const key of ['x', 'y', 'z']) end[key] = THREE.MathUtils.lerp(travel.start[key], end[key], eased);
    pose = end;
    const mapped = door.ready && stepThrough(previous, pose, here().pair ?? pairOpenings(here().frame, targetWorld.frame));
    if (mapped) {
      pose = mapped;
      current = door.destination.key;
      door.reverseScene();
      travel = { stage: 'arrive', elapsed: 0, start: { ...pose } };
    }
  } else {
    const end = inFrame(3.25, here().frame);
    for (const key of ['x', 'y', 'z']) end[key] = THREE.MathUtils.lerp(travel.start[key], end[key], eased);
    end.yaw = travel.start.yaw + Math.PI * eased;
    pose = end;
    if (t === 1) {
      travel = null;
      pose.yaw = here().frame.yaw;
      sync();
      canvas.focus({ preventScroll: true });
    }
  }
  setCamera();
}

const resize = new ResizeObserver(() => {
  const { width, height } = canvas.getBoundingClientRect();
  renderer.setSize(width, height, false);
  camera.aspect = width / Math.max(1, height);
  camera.updateProjectionMatrix();
});
resize.observe(canvas);
let previousTime;
renderer.setAnimationLoop(time => {
  const seconds = previousTime === undefined ? 0 : Math.max(0, (time - previousTime) / 1000);
  previousTime = time;
  const frame = controls.sample();
  const reduced = motionPreference.matches || frame.reduced;
  const now = performance.now();
  if (lifetime && !canCross(lifetime, now)) {
    if (travel?.stage === 'depart') { travel = null; faceDoor(); }
    close();
  }
  move(seconds, reduced);
  walkLane(seconds, now, frame);
  const wasReady = door.ready, wasClosed = door.closed;
  const progress = door.step(seconds, reduced);
  if (door.ready && !lifetime && door.destination.kind === 'scene') {
    lifetime = openingWindow(now, 0, 180_000);
    counter.hidden = false;
  }
  if (lifetime) {
    const left = Math.ceil((lifetime.until - now) / 1000);
    if (left !== secondsLeft) counter.textContent = ' · ' + left + 's';
    secondsLeft = left;
  }
  const distance = localPoint(pose, here().frame).z;
  const near = Math.min(.012, Math.max(.001, distance * .25));
  if (near !== camera.near) { camera.near = near; camera.updateProjectionMatrix(); }
  const source = here().surface;
  const remote = door.destination?.kind === 'scene' ? worlds[door.destination.key].surface : null;
  // Open the paired leaf too, so it does not occlude the view into the other studio.
  remote?.update(progress, seconds, !reduced);
  const state = source.update(progress, seconds, !reduced);
  graphics.render(source, camera, state, remote);
  if (door.ready !== wasReady || door.closed !== wasClosed) sync();
  walk.disabled = !door.ready || !!travel || !jump.grounded;
  controls.paint(frame);
});
document.addEventListener('visibilitychange', () => { previousTime = undefined; });
window.addEventListener('pagehide', event => {
  if (event.persisted) return;
  renderer.setAnimationLoop(null);
  resize.disconnect();
  for (const world of Object.values(worlds)) { world.surface.dispose(); world.dispose(); }
  graphics.dispose();
  renderer.dispose();
});
faceDoor();
choose();
document.querySelector('.controls').hidden = false;
element('fallback').hidden = true;
