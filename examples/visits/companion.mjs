// Private, in-memory example for a single owner. The host keeps this handle.
// Only the body returned for the active visit belongs in a scene. No network.
import { fallback, parse } from './avatar.mjs';

export function createCompanion({ name, look = fallback, style = 'pearl' },
  { mayAppear = () => false, now = () => performance.now() } = {}) {
  if (typeof name !== 'string' || name.trim() !== name ||
      !/^[\p{L}\p{N}][\p{L}\p{M}\p{N} '’-]{0,23}$/u.test(name)) throw Error('Choose a short name');
  if (!['pearl', 'orbit'].includes(style)) throw Error('Unknown light style');
  // Copy the validated appearance. No endpoint, tools, grant, owner or inbox.
  const original = parse(JSON.stringify(look));
  const seen = new WeakSet();
  let current, waiting = false, until = 0;

  function sendHome() {
    current = undefined;
    waiting = false;
    until = 0;
  }
  function allowed(visit) {
    try {
      return !!visit && typeof visit === 'object' && now() < until && mayAppear(visit) === true;
    } catch { return false; }
  }
  function active(visit) {
    if (!current || current !== visit) return false;
    if (allowed(current)) return true;
    sendHome();
    return false;
  }
  function follow(visit) {
    if (current && current !== visit) return false;
    if (!current) {
      until = now() + 15 * 60 * 1000; // Local example only. Crossing never renews it.
      current = visit;
    }
    if (!active(visit)) return false;
    seen.add(visit);
    waiting = false;
    return true;
  }
  function waitHere(visit) {
    if (!active(visit)) return false;
    waiting = true;
    return true;
  }
  // Only call after the host confirms the human's leg. Pass fresh, local
  // visit handles. Never register a second visitor or request a crossing.
  function arrived(from, to) {
    if (!active(from) || seen.has(to)) return false;
    if (waiting || !allowed(to)) {
      sendHome();
      return false;
    }
    seen.add(to);
    current = to;
    return true;
  }
  function body(visit, { narrow = false, people = 1 } = {}) {
    if (!active(visit)) return null;
    const trail = !waiting && people >= 2;
    const appearance = trail ? { ...fallback, tint: original.tint } : structuredClone(original);
    return {
      role: 'companion', name, look: appearance,
      style: appearance.kind === 'light' ? style : null,
      formation: waiting ? 'waiting' : narrow || trail ? 'behind' : 'alongside',
    };
  }
  return Object.freeze({ follow, waitHere, sendHome, arrived, body });
}
