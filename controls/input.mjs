import { defaults } from './profile.mjs';

// World supplies a trusted, locally hit-tested target, never an action URL.
// A blocked sightline hides the target. A visible but locked door stays inert.
export function primary({ menu, paused, target, grounded = true, canJump = true } = {}) {
  if (paused) return { action: null, label: 'Paused' };
  if (menu) return { action: 'select', label: 'Select', id: menu };
  if (target?.visible === true && target.facing === true &&
      Number.isFinite(target.distance) && target.distance >= 0 &&
      Number.isFinite(target.reach) && target.distance <= target.reach &&
      typeof target.id === 'string' && target.id) {
    const { id, state } = target;
    if (state === 'opening') return { action: null, label: 'Opening…', id };
    if (state === 'closed') return { action: 'choose', label: 'Choose destination', id };
    if (state === 'object') return { action: 'interact', label: target.label || 'Interact', id };
    if (state === 'link') return { action: 'review', label: 'Review destination', id };
    if (state === 'ready' && grounded) return { action: 'cross', label: 'Walk through', id };
    return { action: null, label: grounded ? 'Unavailable' : 'Landing…', id };
  }
  return grounded && canJump ? { action: 'jump', label: 'Jump' } : { action: null, label: grounded ? '' : 'Landing…' };
}

// Use the same prompt for rendering and dispatch. A stale press is consumed,
// never repurposed for a new destination or an unexpected jump.
export function activate(shown, context, input = 'primary') {
  const live = primary(context);
  if (!shown || !live.action || shown.id !== live.id || shown.action !== live.action || shown.label !== live.label) return null;
  if (input === 'jump') {
    if (context?.menu || context?.canJump === false || context?.grounded === false) return null;
    return { action: 'jump', label: 'Jump' };
  }
  if (input === 'interact' && live.action === 'jump') return null;
  return ['primary', 'jump', 'interact'].includes(input) ? live : null;
}

const clamp = n => Number.isFinite(n) ? Math.max(-1, Math.min(1, n)) : 0;
function vector(x, y, threshold = 0) {
  x = clamp(x);
  y = clamp(y);
  const length = Math.hypot(x, y);
  if (length <= threshold) return [0, 0];
  const scale = (Math.min(1, length) - threshold) / ((1 - threshold) * length);
  return [x * scale, y * scale];
}
const sum = (a, b) => vector(a[0] + b[0], a[1] + b[1]);
const idle = () => ({ move: [0, 0], look: [0, 0], presses: [], sprint: false });

// Sample once per frame. Pass only the chosen local controller. Reconnecting,
// switching controllers, closing a menu or regaining focus requires neutral.
export function createInput(settings = defaults) {
  let held = new Set(), previousPad = null, wait = false, toggle = false;
  function reset() { held.clear(); wait = true; toggle = false; }
  function sample({ pad, keys = new Set(), move = [0, 0], look = [0, 0], focus = true, menu = false } = {}) {
    if (!focus) { reset(); return idle(); }
    if (pad?.mapping !== 'standard' || pad.connected === false) pad = null;
    const index = pad ? pad.index ?? 0 : null;
    if (previousPad !== index) { reset(); previousPad = index; }
    const down = i => Boolean(pad?.buttons?.[i]?.pressed || pad?.buttons?.[i]?.value > .55);
    const pressed = new Set();
    for (const [action, code] of Object.entries(settings.keys)) if (keys.has(code)) pressed.add(action);
    for (const [action, button] of Object.entries(settings.pad)) if (down(button)) pressed.add(action);
    const stick = i => vector(pad?.axes?.[i], pad?.axes?.[i + 1], settings.deadzone);
    const axes = settings.leftHanded ? 2 : 0;
    const walk = sum(sum(stick(axes), move), [
      Number(down(15) || pressed.has('right')) - Number(down(14) || pressed.has('left')),
      Number(down(13) || pressed.has('backpedal')) - Number(down(12) || pressed.has('forward')),
    ]);
    const gaze = sum(stick(2 - axes), look);
    if (wait) {
      if (!pressed.size && !walk.some(Boolean) && !gaze.some(Boolean)) wait = false;
      return idle();
    }
    const presses = [...pressed].filter(key => !held.has(key) &&
      !['forward','backpedal','left','right','sprintHold','sprintAlt','sprintToggle'].includes(key));
    if (menu) toggle = false;
    else if (pressed.has('sprintToggle') && !held.has('sprintToggle') && settings.sprint !== 'hold') toggle = !toggle;
    const holding = pressed.has('sprintHold') || pressed.has('sprintAlt') || (settings.sprint === 'hold' && pressed.has('sprintToggle'));
    if (!menu && settings.sprint === 'toggle' && holding && !held.has('sprintHold') && !held.has('sprintAlt')) toggle = !toggle;
    held = pressed;
    if (menu) return { ...idle(), presses, navigate: walk };
    return { move: walk, look: [gaze[0] * settings.sensitivity, gaze[1] * settings.sensitivity * (settings.invertY ? -1 : 1)],
      presses, sprint: toggle || (settings.sprint !== 'toggle' && holding) };
  }
  return { sample, reset };
}

// A short, grounded arc for the studio lane. The host owns collision and
// landing checks. Apply this offset above the floor, never to the floor itself.
export function createJump() {
  let elapsed = 0, duration = 0;
  return {
    get grounded() { return !duration; },
    start(clearance) {
      if (duration || !Number.isFinite(clearance) || clearance <= 0) return false;
      duration = Math.sqrt(Math.min(.52, clearance) / 2);
      elapsed = 0;
      return true;
    },
    step(seconds) {
      if (!Number.isFinite(seconds) || seconds < 0) throw new RangeError('Invalid jump time');
      elapsed += seconds;
      if (elapsed >= duration) { duration = 0; return 0; }
      return 8 * elapsed * (duration - elapsed);
    },
  };
}
