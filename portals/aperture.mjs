import { pairOpenings, clearHalfWidth } from './walkthrough.mjs';

// A data-only agreement. No URLs, executable effects or implied permissions.
// Values are in metres, local +Z points into the room. Preserve the original
// physical frame for the surround even when the negotiated passage is smaller.
export const FORMAT = 'mxt8-aperture/1';
const shapes = ['vault', 'rectangle'];
const keys = (obj, expected) => obj && typeof obj === 'object' && !Array.isArray(obj) &&
  Object.keys(obj).length === expected.split(',').length && expected.split(',').every(k => Object.hasOwn(obj, k));
export function endpoint(value) {
  if (!keys(value, 'format,frame,profiles') || value.format !== FORMAT ||
      !keys(value.frame, 'height,width,x,y,yaw,z') ||
      !Object.values(value.frame).every(Number.isFinite) ||
      value.frame.width <= 0 || value.frame.height <= 0 ||
      ![value.frame.y - value.frame.height / 2, value.frame.y + value.frame.height / 2].every(Number.isFinite) ||
      !Array.isArray(value.profiles) || !value.profiles.length || value.profiles.length > shapes.length ||
      new Set(value.profiles).size !== value.profiles.length || ![...value.profiles].every(p => shapes.includes(p)))
    throw new TypeError('Unsupported aperture endpoint');
  return Object.freeze({ format: FORMAT, frame: Object.freeze({ ...value.frame }),
    profiles: Object.freeze([...value.profiles]) });
}

export function agreeOpening(a, b, { radius = .22, eye = 1.7, head = .14 } = {}) {
  a = endpoint(a);
  b = endpoint(b);
  const profile = shapes.find(p => a.profiles.includes(p) && b.profiles.includes(p));
  if (!profile) throw new RangeError('No shared aperture profile');
  const pair = pairOpenings(a.frame, b.frame, radius);
  const { width, height } = pair.source;
  if (![head, eye].every(Number.isFinite) || head < 0 || eye <= .025 || eye + head >= height)
    throw new RangeError('Insufficient head clearance');
  // A vault has a level sill, vertical sides and two circular upper corners.
  // Neither a moving rim nor a departure effect may change this boundary.
  const corner = profile === 'vault' ? Math.min(width / 2, height * .31) : 0;
  const aperture = Object.freeze({ profile, width, height, corner, eye, head });
  const result = Object.freeze({ ...pair, aperture, localFrame: a.frame, farFrame: b.frame });
  if (clearHalfWidth(result, eye) <= 0) throw new RangeError('No clear walking lane');
  return result;
}
