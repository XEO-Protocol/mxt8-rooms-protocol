import { canCross, stepThrough } from '../../portals/walkthrough.mjs';

// Host-side reference for one direction of one shared opening. Build a
// separate return offer on the same clock. No group ticket or remote code.
export function passage({ opening, route, pair, read, admit, clear, commit, now }) {
  const { token, ready, until } = opening;
  const window = Object.freeze({ ready, until });
  if (!token || !route || !Number.isFinite(ready) || !(until > ready) || !Number.isFinite(until)) {
    throw new TypeError('Expected a pinned, expiring door');
  }
  const participants = new Set();
  let stopped = false;
  function consentFor(member) {
    if (participants.has(member)) throw new Error('Duplicate traveller');
    participants.add(member);
    const { side, revision } = read(member);
    let choice = 'pending';
    function active() {
      const current = read(member);
      return !stopped && current?.linked === true && current.token === token && current.route === route &&
        current.revision === revision && current.side === side && now() < until;
    }
    return {
      // Associate these callbacks with this member's authenticated session.
      answer(accept) {
        if (choice !== 'pending' || !active()) return false;
        choice = accept === true ? 'accepted' : 'declined';
        return choice === 'accepted';
      },
      release() { choice = 'released'; },
      // Only the trusted room calls this with a continuous movement segment.
      // The host rechecks revision, occupancy, door token and access atomically.
      cross(previous, next) {
        if (choice !== 'accepted' || !active() || !canCross(window, now())) return false;
        const landing = stepThrough(previous, next, pair);
        if (!landing) return false;
        if (!admit(member) || !clear(member, previous, next, landing)) {
          choice = 'refused';
          return false;
        }
        if (choice !== 'accepted' || !active() || !canCross(window, now())) return false;
        choice = 'spent';
        return commit(member, { side, token, route, revision, landing }) === true;
      },
    };
  }
  return { consentFor, stop() { stopped = true; } };
}
