import { defaults, profile, binding, parseProfile } from '../../controls/profile.mjs';
import { createInput, primary, activate } from '../../controls/input.mjs';

const byId = id => document.getElementById(id);
const storageKey = 'mxt8.studio.controls.1';
const actionNames = { primary: 'Jump / use / select', sprintHold: 'Hold sprint', sprintToggle: 'Toggle sprint',
  sprintAlt: 'Alternate sprint', backpedal: 'Walk back', back: 'Cancel', menu: 'Controls' };

export function connectControls(canvas, context, act) {
  const button = byId('action'), hint = byId('hint'), routes = byId('routes'), settings = byId('preferences');
  const form = byId('options'), selectors = byId('bindings');
  const keys = new Set(), pointers = new Map();
  let current = defaults, editing, shown, contact, lastHint, steering = false, remember = false;
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved) { current = parseProfile(saved); remember = true; }
  } catch { /* Storage is optional. */ }
  let reader = createInput(current);
  let touchHints = navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches;
  window.addEventListener('pointerdown', e => { touchHints = e.pointerType === 'touch'; });
  const modal = () => document.querySelector('dialog[open]');
  const label = (action, device = 'pad') => binding(current, device, action);
  const key = action => label(action, 'keys');
  function reset() {
    keys.clear();
    pointers.clear();
    reader.reset();
    contact = null;
    steering = false;
  }
  function show(dialog) {
    reset();
    dialog.showModal();
  }
  function edit(prefs) {
    editing = prefs;
    for (const field of form.querySelectorAll('[name]')) {
      if (field.type === 'checkbox') field.checked = prefs[field.name];
      else field.value = prefs[field.name];
    }
    byId('speed').value = prefs.sensitivity + '×';
    byId('zone').value = Math.round(prefs.deadzone * 100) + '%';
    for (const select of selectors.querySelectorAll('select')) {
      const { device, action } = select.dataset;
      for (const option of select.options) {
        const code = device === 'pad' ? Number(option.value) : option.value;
        option.textContent = binding({ ...prefs, [device]: { [action]: code } }, device, action);
      }
      select.value = prefs[device][action];
    }
  }
  for (const device of ['pad', 'keys']) {
    const choices = device === 'pad' ? Array.from({ length: 12 }, (_, i) => i) :
      [...new Set([...Object.values(defaults.keys), ...Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ', c => 'Key' + c)])];
    for (const action of Object.keys(defaults[device])) {
      if (action === 'collection') continue; // This demo has no inventory.
      const row = document.createElement('label'), select = document.createElement('select');
      Object.assign(select.dataset, { device, action });
      for (const code of choices) select.add(new Option('', code));
      row.append((device === 'pad' ? 'Pad · ' : 'Key · ') + (actionNames[action] || action), select);
      selectors.append(row);
    }
  }
  form.oninput = e => {
    const field = e.target, { device, action } = field.dataset;
    if (device) edit(profile(editing, { [device]: { [action]: device === 'pad' ? Number(field.value) : field.value } }));
    else if (field.name) edit(profile(editing, { [field.name]: field.type === 'checkbox' ? field.checked :
      field.type === 'range' ? field.valueAsNumber : field.value }));
  };
  byId('reset').onclick = () => edit(defaults);
  form.onsubmit = e => {
    e.preventDefault();
    current = editing;
    remember = byId('remember').checked;
    try {
      if (remember) localStorage.setItem(storageKey, JSON.stringify(current));
      else localStorage.removeItem(storageKey);
    } catch { remember = false; }
    reader = createInput(current);
    settings.close();
  };
  byId('settings').onclick = () => {
    edit(current);
    byId('remember').checked = remember;
    byId('guide').textContent = 'Move with the movement stick or D-pad. Use the other stick to look. ' +
      label('primary') + ' selects, ' + label('back') + ' goes back and ' + label('departures') + ' opens Departures. ' +
      (current.sprint !== 'hold' ? 'Click ' + label('sprintToggle') + ' to toggle sprint. ' : '') +
      (current.sprint === 'toggle' ? 'Tap ' : 'Hold ') + label('sprintHold') + ' or ' + label('sprintAlt') + ' to sprint.';
    show(settings);
  };
  for (const close of document.querySelectorAll('[data-close]')) close.onclick = () => modal().close();
  for (const dialog of [settings, routes]) dialog.onclose = () => { reset(); canvas.focus({ preventScroll: true }); };

  function departures() {
    const list = byId('routes-list');
    list.replaceChildren();
    if (byId('destination').disabled) {
      const close = document.createElement('button');
      close.textContent = 'Close door to change destination';
      close.onclick = () => { routes.close(); act('back'); };
      list.append(close);
    } else {
      for (const option of byId('destination').options) {
        if (option.value === 'custom' && !byId('address').value) continue;
        const entry = document.createElement('button');
        entry.textContent = option.value === 'custom' ? 'Entered address' : option.text;
        entry.onclick = () => { routes.close(); act('open', option.value); };
        list.append(entry);
      }
    }
    show(routes);
  }
  function trigger(input, prompt = shown) {
    if (modal()) return;
    if (input === 'menu') return byId('settings').click();
    if (input === 'back') { reset(); return act('back'); }
    if (input === 'departures' && !context().paused) return departures();
    const result = activate(prompt, context(), input);
    if (result?.action === 'choose') departures();
    else if (result) act(result.action);
  }
  // Preserve the prompt at pointer-down even if the view changes before release.
  button.onpointerdown = () => { contact = shown; };
  button.onpointercancel = () => { contact = null; };
  button.onclick = e => {
    trigger('primary', e.detail ? contact : shown);
    contact = null;
    if (!modal() && document.activeElement === button) canvas.focus({ preventScroll: true });
  };

  function navigate(frame) {
    const dialog = modal();
    if (frame.presses.includes('back') || frame.presses.includes('menu')) return dialog.close();
    const focused = document.activeElement;
    if (frame.presses.includes('primary')) { focused?.click(); return; }
    const [x, y] = frame.navigate ?? [0, 0];
    if (Math.max(Math.abs(x), Math.abs(y)) < .4) { steering = false; return; }
    if (steering || Math.max(Math.abs(x), Math.abs(y)) < .6) return;
    steering = true;
    if (Math.abs(y) >= Math.abs(x)) {
      const fields = [...dialog.querySelectorAll('button,input,select,summary')].filter(el => el.getClientRects().length && !el.disabled);
      fields.at((fields.indexOf(focused) + Math.sign(y)) % fields.length)?.focus();
    } else if (focused.matches('select,input[type=range]')) {
      if (focused.matches('select')) focused.selectedIndex = Math.max(0, Math.min(focused.options.length - 1, focused.selectedIndex + Math.sign(x)));
      else if (x > 0) focused.stepUp();
      else focused.stepDown();
      focused.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }
  window.addEventListener('keydown', e => {
    if (modal() || e.altKey || e.ctrlKey || e.metaKey || e.target.matches('select,input,textarea,[contenteditable]') ||
        (e.code === 'Space' && e.target.matches('button,a'))) return;
    const action = Object.keys(current.keys).find(k => current.keys[k] === e.code);
    if (!action || action === 'collection') return;
    touchHints = false;
    e.preventDefault();
    if (e.repeat) return;
    if (['forward','left','backpedal','right','sprintHold'].includes(action)) keys.add(e.code);
    else trigger(action);
  });
  window.addEventListener('keyup', e => keys.delete(e.code));
  window.addEventListener('blur', reset);
  window.addEventListener('gamepaddisconnected', reset);
  document.addEventListener('visibilitychange', reset);
  canvas.onpointerdown = e => {
    const bounds = canvas.getBoundingClientRect();
    const left = e.clientX < bounds.left + bounds.width / 2;
    const axis = e.pointerType === 'touch' && left !== current.leftHanded ? 'move' : 'look';
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { axis, x: e.clientX, y: e.clientY, delta: [0, 0] });
  };
  canvas.onpointermove = e => {
    const ptr = pointers.get(e.pointerId);
    if (ptr) ptr.delta = [(e.clientX - ptr.x) / 62, (e.clientY - ptr.y) / 62];
  };
  canvas.onlostpointercapture = e => pointers.delete(e.pointerId);

  function sample() {
    let pad;
    try { pad = Array.from(navigator.getGamepads?.() ?? []).find(p => p?.connected && p.mapping === 'standard'); }
    catch { /* Restricted browser. */ }
    const touch = {};
    for (const ptr of pointers.values()) touch[ptr.axis] = ptr.delta;
    const focus = !document.hidden && document.hasFocus();
    const frame = reader.sample({ pad, keys, ...touch, focus, menu: !!modal() });
    if (modal()) navigate(frame);
    else if (frame.presses.length) trigger(frame.presses[0]);
    const message = pad ? label('primary') + ' jumps or interacts · ' + label('departures') + ' Departures · ' +
      label('back') + ' Back · ' + label('menu') + ' Controls' :
      touchHints ? (current.leftHanded ? 'Right' : 'Left') + ' side to move. Drag the other side to look. Tap the action to jump or interact.' :
      [key('forward'), key('left'), key('backpedal'), key('right')].join('') + ' to move · Drag to look · ' +
      key('jump') + ' to jump · ' + key('interact') + ' to interact · ' + key('departures') + ' for Departures';
    if (message !== lastHint) { hint.textContent = message; lastHint = message; }
    return { ...frame, pad: !!pad, reduced: current.reducedMotion, paused: !focus || !!modal() };
  }
  function paint(frame) {
    shown = primary(context());
    button.hidden = !!modal() || !shown.label || shown.label === 'Paused';
    button.disabled = !shown.action;
    const icon = frame.pad ? label('primary') : touchHints ? '' :
      key(shown.action === 'jump' ? 'jump' : 'interact');
    const text = shown.action && icon ? icon + ' · ' + shown.label : shown.label;
    if (button.textContent !== text) {
      if (shown.action && icon) {
        const glyph = document.createElement('span');
        glyph.textContent = icon;
        glyph.className = frame.pad ? 'pad-label' : 'key-label';
        button.replaceChildren(glyph, ' · ' + shown.label);
      } else button.textContent = text;
    }
  }
  return { sample, paint, reset };
}
