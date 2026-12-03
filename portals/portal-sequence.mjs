// One reversible timeline keeps the leaf, liquid opening and walking gate in sync.
export const PORTAL_OPEN_SECONDS = 4;
const clamp = x => Math.max(0, Math.min(1, x));
const ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export function advancePortal(progress, target, dt) {
  const step = Math.max(0, dt) / PORTAL_OPEN_SECONDS;
  return target ? Math.min(1, progress + step) : Math.max(0, progress - step);
}

export function portalSequence(progress) {
  const p = clamp(progress);
  return {
    door: ease(0, .28, p),
    ignition: ease(.35, .44, p),
    reveal: ease(.44, .90, p),
    settled: ease(.90, 1, p),
    phase: p === 0 ? 'sealed' : p < .28 ? 'door' : p < .35 ? 'light' : p < .44 ? 'igniting' : p < .90 ? 'expanding' : p < 1 ? 'settling' : 'open',
  };
}

export function portalReady({ connected, opening, targetOpen }) {
  return connected && opening === 1 && targetOpen === 1;
}
