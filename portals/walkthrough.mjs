import { crossing, throughPose } from './portal-math.mjs';

const finitePoint = p => p && [p.x, p.y, p.z].every(Number.isFinite);

// Metres, +Y up. Fit both physical openings around the same clear rectangle.
// Keep the sill fixed and preserve human scale even for a very tall arch.
export function pairOpenings(a, b, radius = 0.22) {
  for (const f of [a, b]) {
    if (!finitePoint(f) || ![f.yaw, f.width, f.height].every(Number.isFinite)) {
      throw new TypeError('Expected a finite upright frame');
    }
  }
  const width = Math.min(a.width, b.width), height = Math.min(a.height, b.height);
  if (!Number.isFinite(radius) || radius < 0 || width <= 2 * radius || height <= 0.05) {
    throw new RangeError('Insufficient common clearance');
  }
  const fit = f => Object.freeze({ ...f, y: f.y - f.height / 2 + height / 2, width, height });
  return Object.freeze({ source: fit(a), destination: fit(b), radius });
}

// Call only for an admitted, open pair and a continuous movement segment.
// The same pose transform works for forward, sideways and backward travel.
export function stepThrough(previous, next, { source, destination, radius }) {
  if (!finitePoint(previous) || !finitePoint(next) || !Number.isFinite(next.yaw) ||
      (next.pitch !== undefined && !Number.isFinite(next.pitch))) return null;
  if (!crossing(previous, next, source, destination, radius)) return null;
  return throughPose(next, source, destination);
}

// Use one monotonic clock at the authority. Both endpoints and every visitor
// share the same window. Crossing and reversing never mint a fresh window.
export function openingWindow(start, openingMs = 4000, lifetimeMs = 60000) {
  const ready = start + openingMs, until = ready + lifetimeMs;
  if (![start, openingMs, lifetimeMs, ready, until].every(Number.isFinite) ||
      openingMs < 0 || lifetimeMs <= 0 || until <= ready) throw new RangeError('Invalid opening window');
  return Object.freeze({ start, ready, until });
}

export function canCross(opening, now) {
  return !!opening && Number.isFinite(now) && now >= opening.ready && now < opening.until;
}
