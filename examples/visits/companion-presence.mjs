// Optional host adapter. Attach at most one visual to an admitted human.
// Derive viewer, subject, instance and revision from the local session store.
// Never use a client-provided subject, room, trip ID or role for access.
import { parse } from './avatar.mjs';

export function visibleCompanion(body) {
  if (!body || typeof body !== 'object') return null;
  try {
    const look = parse(JSON.stringify(body.look));
    return look.kind === 'figure' ? {look}
      : {look, style:body.style === 'orbit' ? 'orbit' : 'pearl'};
  } catch { return null; }
}

export function createCompanionPresence({ mayShow = () => false, now = () => performance.now() } = {}) {
  const slots = new WeakMap();
  function allowed(owner, room) {
    try { return !!room && mayShow(owner,room) === true; }
    catch { return false; }
  }
  function clear(owner) { slots.delete(owner); }
  function show(owner, {room, revision, consent, body}) {
    clear(owner);
    if (consent !== true || !allowed(owner,room) || !Number.isSafeInteger(revision)) return false;
    const visual = visibleCompanion(body);
    if (!visual) return false;
    slots.set(owner,{room,revision,visual,until:now()+15*60*1000});
    return true;
  }
  function active(owner, room, revision) {
    const entry = slots.get(owner);
    if (!entry) return false;
    if (room !== entry.room || revision !== entry.revision || !(now() < entry.until) || !allowed(owner,room)) {
      clear(owner);
      return false;
    }
    return true;
  }
  function forViewer(owner, {room, revision, viewer, viewerRoom, preview = false}) {
    if (!active(owner,room,revision)) return null;
    if (!viewer || owner === viewer || viewerRoom !== room || preview) return null;
    return structuredClone(slots.get(owner).visual);
  }
  return Object.freeze({show,clear,active,forViewer});
}
