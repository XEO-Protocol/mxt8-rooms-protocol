// Two synthetic hosts with independent session stores. The test harness supplies
// the pairing and a synchronous private channel. Never expose these calls as RPCs.
import { randomUUID } from 'node:crypto';
import { fallback, parse, version } from './avatar.mjs';

export const route = Object.freeze({ origin: 'https://gallery.example.org', revision: '7',
  instance: 'east', arrival: 'foyer' });
export const fixtureLook = Object.freeze({ version, kind: 'figure', tint: '#af80ff', parts: [
  { joint: 'head', shape: 'sphere', at: [0,0,0], size: [.32,.32,.32], colour: '#af80ff' },
] });
const valid = look => {
  try { return parse(JSON.stringify(look)); }
  catch { return null; }
};
const sameRoute = (a, b) => Object.keys(route).every(k => a?.[k] === b?.[k]);

// Produce a new projection for each attempt. Never spread a visitor or profile
// into the message. Unsupported fields, account data and past consent stay home.
export function project(person, choice, supported) {
  const share = {};
  if (supported.includes('name') && choice.name === true && typeof person.name === 'string' &&
      /^[\p{L}\p{M}\p{N} .'-]{1,32}$/u.test(person.name) && person.name.trim()) {
    share.name = person.name.trim();
  }
  if (supported.includes('look') && choice.look === true) {
    const look = valid(person.look);
    if (look) share.look = look;
    if (look?.kind === 'light' && choice.style === true && supported.includes('style') &&
        ['pearl', 'orbit'].includes(person.style)) share.style = person.style;
  }
  return share;
}

function gallery(policy, now) {
  const reservations = new Map(), occupants = new Map();
  const weather = new Map();
  const allowed = peer => policy.admit && policy.admitSession(peer) && policy.safe && policy.ready;
  function check(attempt, visitor, to) {
    if (!attempt || attempt.visitor !== visitor || !sameRoute(attempt.to, to)) return 'invalid';
    if (attempt.outcome !== 'ready') return attempt.outcome;
    if (now() >= attempt.until) return 'expired';
    if (!sameRoute(to, policy.route)) return 'stale';
    if (!allowed(visitor)) return 'denied';
    return 'ready';
  }
  function retire(attempt, outcome) {
    attempt.outcome = outcome;
    delete attempt.share;
    delete attempt.ticket;
    return outcome;
  }
  return {
    reserve(id, visitor, to, share) {
      if (reservations.has(id) || occupants.has(visitor)) return { outcome: 'conflict' };
      const ticket = randomUUID(), until = now() + 30000;
      const attempt = { visitor, to: { ...to }, share: project(share, { name: true, look: true, style: true }, policy.supported),
        until, ticket, outcome: 'ready' };
      const outcome = check(attempt, visitor, to);
      reservations.set(id, attempt);
      if (outcome !== 'ready') return { outcome: retire(attempt, outcome) };
      return { outcome, ticket, until };
    },
    enter(id, visitor, to, ticket) {
      const reservation = reservations.get(id);
      if (!reservation?.ticket || reservation.ticket !== ticket) return 'invalid';
      const outcome = check(reservation, visitor, to);
      if (outcome === 'invalid') return outcome;
      if (outcome !== 'ready') return retire(reservation, outcome);
      if (occupants.has(visitor)) return retire(reservation, 'conflict');
      const share = project(reservation.share, { name: true, look: true, style: true }, policy.supported);
      occupants.set(visitor, { id, landing: to.arrival, name: share.name ?? 'Guest', look: share.look ?? fallback,
        ...(share.style ? {style: share.style} : {}) });
      return retire(reservation, 'entered');
    },
    cancel(id) {
      const reservation = reservations.get(id);
      if (reservation?.outcome === 'ready') return retire(reservation, 'cancelled');
      return 'invalid';
    },
    leave(id, visitor, reason) {
      if (occupants.get(visitor)?.id !== id) return 'invalid';
      occupants.delete(visitor);
      return retire(reservations.get(id), reason);
    },
    status(id, visitor) {
      const attempt = reservations.get(id);
      if (!attempt || attempt.visitor !== visitor) return 'invalid';
      const outcome = check(attempt, visitor, attempt.to);
      if (attempt.outcome === 'ready' && outcome !== 'ready') retire(attempt, outcome);
      return outcome;
    },
    // A visible local event is evidence of a shared instance in the test.
    // It confers no rights, rewards, inventory or real-world effects.
    sky(visitor, startRain) {
      const id = occupants.get(visitor)?.id;
      if (!id) return null;
      const { origin, revision, instance } = reservations.get(id).to;
      const key = JSON.stringify([origin, revision, instance]);
      if (startRain === true) weather.set(key, 'rain');
      return weather.get(key) ?? 'clear';
    },
    view(visitor) { return structuredClone(occupants.get(visitor) ?? null); },
  };
}

export function createHosts({ now = () => performance.now(), destination = route } = {}) {
  // A local fixture runs for one test and is discarded. A real deployment needs
  // authenticated peers, durable recovery and its own retention policy.
  const policy = { route: { ...destination }, supported: ['name','look'],
    admit: true, admitSession: () => true, safe: true, ready: true };
  const home = { allowReturn: true, landmarkAvailable: true };
  const target = gallery(policy, now);
  const sessions = new Map();
  const lobby = { landmark: 'public entrance', yaw: 0 };
  function restore(s) {
    s.active = true;
    if (!home.allowReturn || !home.landmarkAvailable) s.spot = lobby;
  }
  function status(s) {
    if (s.outcome === 'entered' && (!policy.admit || !policy.admitSession(s.peer) || !sameRoute(s.to, policy.route))) {
      target.leave(s.id, s.peer, 'revoked');
      s.outcome = 'revoked';
      restore(s);
    }
    if (s.outcome === 'ready' || s.outcome === 'entered') {
      s.outcome = target.status(s.id, s.peer);
      if (s.outcome !== 'ready') delete s.ticket;
    }
    return { outcome: s.outcome, source: s.active ? { ...s.spot } : null };
  }
  function visitor(person = {}) {
    // Pre-paired by the harness, individually per visitor. Neither host receives
    // the other site's cookie. All secrets below stay in this test process.
    const principal = randomUUID(), peer = randomUUID();
    sessions.set(principal, { peer, active: true, spot: { landmark: 'window', yaw: 1.5 }, outcome: 'home' });
    const s = sessions.get(principal);
    function offer() {
      return { name: 'Gallery', destination: { ...policy.route }, supported: [...policy.supported], return: 'Home or public entrance' };
    }
    function prepare(accepted, choice = {}, required = []) {
      const last = status(s);
      if (last.outcome === 'ready' || !s.active) return { outcome: 'conflict' };
      if (!sameRoute(accepted?.destination, policy.route) || !Array.isArray(accepted?.supported)) return { outcome: 'stale' };
      const supported = policy.supported.filter(f => accepted.supported.includes(f));
      if (required.some(f => !supported.includes(f))) return { outcome: 'incompatible' };
      const to = { ...policy.route };
      const id = randomUUID();
      const request = project(person, choice, supported);
      const result = target.reserve(id, peer, to, request);
      Object.assign(s, { id, to, ...result });
      return { id, outcome: result.outcome, until: result.until };
    }
    // The destination host obtains its own visitor session before committing.
    // A single synchronous step models the agreed commit in this fixture.
    function enter(id, localSession = peer, to = s.to) {
      if (!id || s.id !== id || s.outcome !== 'ready') return 'invalid';
      const outcome = target.enter(id, localSession, to, s.ticket);
      if (outcome === 'invalid') return outcome;
      delete s.ticket;
      s.outcome = outcome;
      if (outcome === 'entered') s.active = false;
      return outcome;
    }
    function end(id, reason = 'returned') {
      if (!id || s.id !== id || !['returned','revoked','cancelled'].includes(reason)) return 'invalid';
      status(s);
      if (reason === 'cancelled' && s.outcome === 'ready') {
        s.outcome = target.cancel(id);
        delete s.ticket;
      } else if (s.outcome === 'entered' && reason !== 'cancelled') {
        if (target.leave(id, peer, reason) !== reason) return 'invalid';
        s.outcome = reason;
        restore(s);
      } else return 'invalid';
      return s.outcome;
    }
    return { offer, prepare, enter, end, status: () => status(s), destination: () => { status(s); return target.view(peer); },
      sky: startRain => { status(s); return target.sky(peer, startRain); },
      // Test instrumentation only. Never sent over a browser connection.
      inspect: () => ({ peer, id: s.id, otherSide: target.status(s.id, peer) }) };
  }
  return { visitor, policy, home };
}
