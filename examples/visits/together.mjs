// Local authority for one guided party on a flat demonstration lane.
// The host authenticates each occupant and retains that occupant's handle.
// Never select the actor from an incoming player ID or publish these handles.
import { randomUUID } from 'node:crypto';
import { fallback, parse } from './avatar.mjs';

export function createLane({ now = () => performance.now(), clear = () => true } = {}) {
  const people = new Set(), offers = new Map(), blocked = new Set();
  const group = [];
  let narrow = false, trail = [];
  const lead = () => group[0];
  // Contact at the surface of each mitten, with room for the arms.
  // Use the host's measured reach for other rigs.
  const spacing = () => group.every(p => p.look.kind === 'figure') ? .94 : .63;
  function eligible(from, to) {
    return people.has(from) && people.has(to) && from !== to &&
      (!group.length || lead() === from) && !group.includes(to) && group.length < 5 &&
      [from, ...group].every(p => !blocked.has(p.id + ':' + to.id) && !blocked.has(to.id + ':' + p.id)) &&
      Math.hypot(from.x - to.x, from.z - to.z) <= 2.5;
  }
  function release(person) {
    const index = group.indexOf(person);
    if (index === 0 || (index === 1 && group.length === 2)) group.length = 0;
    else if (index > 0) group.splice(index, 1);
    if (!group.length) trail = [];
    if (index >= 0) offers.clear();
    for (const [target, offer] of offers) {
      if (target === person || offer.from === person || index === 0) offers.delete(target);
    }
  }
  function visible() {
    return [...people].map(p => {
      const slot = group.indexOf(p);
      const followerLight = slot > 0 && group.length > 2;
      const look = followerLight ? { ...fallback, tint: p.look.tint } : structuredClone(p.look);
      const partner = group[1];
      const touching = group.length === 2 && slot >= 0 && !narrow &&
        Math.abs(partner.x - lead().x - spacing()) < .001 && Math.abs(partner.z - lead().z) < .001;
      return { id: p.id, slot, x: p.x, z: p.z, look,
        hand: touching && look.kind === 'figure' ? (slot === 0 ? 'leftHand' : 'rightHand') : null,
        light: look.kind === 'light' ? p.light : null };
    });
  }
  // Accept SDK selections and older lane snapshots. Never write the local
  // presentation hint into the validated appearance, even during a formation.
  function connect({ look = fallback, style, light = style, x = 0, z = 0 } = {}) {
    if (![x,z].every(Number.isFinite)) throw new Error('Invalid spawn');
    const p = { id: randomUUID(), x, z, light: light === 'orbit' ? 'orbit' : 'pearl', look: fallback };
    try { p.look = parse(JSON.stringify(look)); } catch { /* Local guest. */ }
    people.add(p);
    const find = id => [...people.keys()].find(person => person.id === id);
    function invitation() {
      const o = offers.get(p);
      if (!o || o.until <= now() || !eligible(o.from, p)) { offers.delete(p); return null; }
      return { id: o.id, lead: o.from.id, until: o.until };
    }
    return {
      id: p.id,
      view: () => people.has(p) ? { offer: invitation(), bodies: visible() } : null,
      invite(id) {
        const to = find(id);
        if (!eligible(p, to)) return false;
        const current = offers.get(to);
        if (current?.until > now() && eligible(current.from, to)) return false;
        offers.set(to, { from: p, id: randomUUID(), until: now() + 15000 });
        return true;
      },
      answer(id, accept) {
        const o = invitation();
        if (!o || o.id !== id) return false;
        offers.delete(p);
        if (accept !== true) return false;
        if (!group.length) group.push(find(o.lead));
        group.push(p);
        return true;
      },
      // Send an intention only. The host supplies elapsed time and tests the
      // full swept segment for every member. No participant steers a camera.
      steer(x, z) {
        if (!people.has(p) || (group.includes(p) && p !== lead()) || ![x,z].every(Number.isFinite)) return false;
        const length = Math.max(1, Math.hypot(x,z));
        p.intent = [x / length, z / length];
        return true;
      },
      letGo() { release(p); },
      block(id) {
        const other = find(id);
        if (other && people.has(p)) {
          blocked.add(p.id + ':' + id);
          if (group.includes(p) && group.includes(other)) release(p);
        }
      },
      disconnect() { release(p); people.delete(p); },
    };
  }
  // Keep the most recent few metres of the lead's accepted path. Interpolate
  // by distance so a stop leaves the line in place. New parties start facing +Z.
  function trace(end) {
    const start = { x: lead().x, z: lead().z };
    const path = trail.length ? trail.slice() : [start, { ...start, z: start.z - 3.6 }];
    if (Math.hypot(end.x - start.x, end.z - start.z) > 1e-6) path.unshift(end);
    let length = 0;
    for (let i = 1; i < path.length; i++) {
      length += Math.hypot(path[i].x - path[i-1].x, path[i].z - path[i-1].z);
      if (length >= 3.6) { path.length = i + 1; break; }
    }
    return path.slice(0, 1024);
  }
  function behind(path, offset) {
    for (let i = 1; i < path.length; i++) {
      const a = path[i-1], b = path[i];
      const distance = Math.hypot(b.x - a.x, b.z - a.z);
      if (distance >= offset && distance > 0) {
        return { x: a.x + (b.x - a.x) * offset / distance, z: a.z + (b.z - a.z) * offset / distance };
      }
      offset -= distance;
    }
    return path.at(-1);
  }
  function step(seconds, singleFile = false) {
    if (!Number.isFinite(seconds) || seconds < 0) throw new Error('Invalid timestep');
    narrow = singleFile;
    const distance = 2 * Math.min(.1, seconds);
    const proposals = new Map();
    for (const p of people.keys()) {
      const [x,z] = p.intent ?? [0,0];
      delete p.intent;
      proposals.set(p, { x: p.x + x * distance, z: p.z + z * distance });
    }
    const path = group.length ? trace(proposals.get(lead())) : [];
    for (let i = 1; i < group.length; i++) {
      const p = group[i], first = proposals.get(lead());
      const pair = group.length === 2 && !singleFile;
      const target = pair ? { x: first.x + spacing(), z: first.z } : behind(path, i * .72);
      const dx = target.x - p.x, dz = target.z - p.z;
      const factor = Math.min(1, distance / (Math.hypot(dx,dz) || 1));
      proposals.set(p, factor === 1 ? { ...target } : { x: p.x + dx * factor, z: p.z + dz * factor });
    }
    const safe = p => clear({ x: p.x, z: p.z }, { ...proposals.get(p) }, p.id);
    const ready = group.every(safe);
    if (ready) trail = path;
    for (const [p, next] of proposals) if (group.includes(p) ? ready : safe(p)) Object.assign(p, next);
  }
  return { connect, step };
}
