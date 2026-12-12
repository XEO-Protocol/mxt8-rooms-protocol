import { validateDescriptor, externalLinkError } from '../runtime/descriptor.mjs';
import { advancePortal, portalReady } from './portal-sequence.mjs';

// One physical doorway can be aimed again once it is fully closed.
export class DepartureDoor {
  #destination = null;
  #origin = null;
  #progress = 0;
  #opening = false;

  get destination() { return this.#destination; }
  get progress() { return this.#progress; }
  get opening() { return this.#opening; }
  get closed() { return !this.#opening && this.#progress === 0; }
  get ready() {
    return portalReady({ connected: !!this.#destination, opening: this.#progress, targetOpen: Number(this.#opening) });
  }
  get visitURL() {
    return this.ready && this.#destination.kind === 'external' ? this.#destination.url : null;
  }

  connectExternal(descriptor) {
    const checked = validateDescriptor(descriptor);
    if (!checked.ok) throw new Error(checked.errors.join(', '));
    const problem = externalLinkError(descriptor);
    if (problem) throw new Error(problem);
    this.#connect({ kind: 'external', title: descriptor.title, url: new URL(descriptor.launch.url).href });
  }

  // The host resolves this key in its own trusted, already-loaded scene table.
  connectScene(key, origin = null) {
    if (typeof key !== 'string' || !key.trim()) throw new Error('Choose a local scene key');
    if (origin !== null && (typeof origin !== 'string' || !origin.trim() || origin === key)) {
      throw new Error('Choose two distinct local scene keys');
    }
    this.#connect({ kind: 'scene', key });
    this.#origin = origin;
  }

  // Only reverse an existing, ready pair. Never accept a new target in transit.
  reverseScene() {
    if (!this.ready || this.#destination.kind !== 'scene' || !this.#origin) throw new Error('No open scene pair');
    const key = this.#origin;
    this.#origin = this.#destination.key;
    this.#destination = Object.freeze({ kind: 'scene', key });
  }

  #connect(destination) {
    if (!this.closed) throw new Error('Close the door before changing its destination');
    this.#origin = null;
    this.#destination = destination && Object.freeze(destination);
  }

  disconnect() { this.#connect(null); }

  open() {
    if (!this.#destination) throw new Error('Choose a destination first');
    this.#opening = true;
  }

  close() { this.#opening = false; }

  step(seconds, reducedMotion = false) {
    if (!Number.isFinite(seconds) || seconds < 0) throw new RangeError('Expected non-negative seconds');
    const target = Number(this.#opening);
    this.#progress = reducedMotion ? target : advancePortal(this.#progress, target, seconds);
    return this.#progress;
  }
}
