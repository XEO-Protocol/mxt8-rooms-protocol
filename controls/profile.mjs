// This optional extension carries no input events, device identifiers or authority.
export const capability = Object.freeze({ id: 'org.mxt8.controls', major: 1, required: false });
export const version = 'mxt8-controls/1';
export const defaults = Object.freeze({
  version, labels: 'xbox', sensitivity: 1, deadzone: .16, invertY: false,
  leftHanded: false, reducedMotion: false, vibration: false, sprint: 'both',
  pad: Object.freeze({ primary: 0, back: 1, collection: 2, departures: 3,
    sprintHold: 7, sprintAlt: 4, sprintToggle: 10, menu: 9 }),
  keys: Object.freeze({ forward: 'KeyW', left: 'KeyA', backpedal: 'KeyS', right: 'KeyD',
    jump: 'Space', interact: 'KeyE', back: 'Escape', departures: 'KeyP',
    collection: 'KeyI', sprintHold: 'ShiftLeft', menu: 'KeyM' }),
});

const labels = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3'],
  playstation: ['Cross', 'Circle', 'Square', 'Triangle', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3'],
};
export function binding(profile, device, action) {
  if (!Object.hasOwn(profile[device], action)) return undefined;
  const code = profile[device][action];
  return device === 'pad' ? labels[profile.labels][code] : code.replace(/^(Key|Digit)/, '').replace('ShiftLeft', 'Shift');
}

function check(condition) {
  if (!condition) throw new TypeError('Invalid controls profile');
}
function record(value, allowed) {
  check(value && typeof value === 'object' && !Array.isArray(value) &&
    Object.getPrototypeOf(value) === Object.prototype &&
    Object.keys(value).every(key => Object.hasOwn(allowed, key)));
}

// Swapping keeps the displaced action reachable. World and visitor preferences
// are small patches, applied in that order. Reject ambiguous patches.
function remap(base, changes, device) {
  record(changes, base);
  const result = { ...base };
  const used = new Set();
  for (const key of Object.keys(base)) {
    if (!Object.hasOwn(changes, key)) continue;
    const code = changes[key];
    check(!used.has(code));
    used.add(code);
    check(device === 'pad' ? Number.isInteger(code) && code >= 0 && code <= 11 :
      typeof code === 'string' && /^(Key[A-Z]|Digit[0-9]|Space|ShiftLeft|ShiftRight|Escape|Arrow(Up|Down|Left|Right))$/.test(code));
    const previous = Object.keys(result).find(k => result[k] === code);
    if (previous) result[previous] = result[key];
    result[key] = code;
  }
  return Object.freeze(result);
}
export function profile(world = {}, visitor = {}) {
  let result = defaults;
  for (const patch of [world, visitor]) {
    record(patch, defaults);
    const next = { ...result, ...patch };
    check(next.version === version && typeof next.labels === 'string' && Object.hasOwn(labels, next.labels));
    check(['both', 'hold', 'toggle'].includes(next.sprint));
    check(Number.isFinite(next.sensitivity) && next.sensitivity >= .25 && next.sensitivity <= 3);
    check(Number.isFinite(next.deadzone) && next.deadzone >= 0 && next.deadzone <= .5);
    for (const key of ['invertY','leftHanded','reducedMotion','vibration']) check(typeof next[key] === 'boolean');
    for (const device of ['keys','pad']) next[device] = remap(result[device], next[device], device);
    result = Object.freeze(next);
  }
  return result;
}

export function changedBindings(current, base = defaults) {
  return ['keys', 'pad'].flatMap(device => Object.keys(base[device])
    .filter(action => current[device][action] !== base[device][action])
    .map(action => ({ device, action, label: binding(current, device, action) })));
}

export function parseProfile(text) {
  check(typeof text === 'string' && text.length <= 4096 && new TextEncoder().encode(text).length <= 4096);
  const data = JSON.parse(text);
  check(data?.version === version);
  // Reject ambiguous duplicate names, including escaped equivalents.
  const stack = [];
  for (const [token, key] of text.matchAll(/("(?:\\.|[^"\\])*")\s*:|"(?:\\.|[^"\\])*"|[{}]/g)) {
    if (token === '{') stack.push(new Set());
    else if (token === '}') stack.pop();
    else if (key) {
      const name = JSON.parse(key);
      check(!stack.at(-1).has(name));
      stack.at(-1).add(name);
    }
  }
  return profile({}, data);
}
