import checkSchema from './schema.generated.mjs';

// Called only after descriptor validation. Direct travel supports external HTTPS links.
export function externalLinkError(descriptor) {
  if (descriptor.launch.mode !== 'external-web' || descriptor.capabilities.some(c => c.required)) {
    return 'unsupported_connection';
  }
  return null;
}

export const MAX_DESCRIPTOR_BYTES = 32 * 1024;
export const MAX_JSON_DEPTH = 16;
const forbiddenKeys = new Set(['__proto__', 'prototype', 'constructor']);
const credentialKeys = new Set(['access_token', 'id_token', 'refresh_token', 'api_key', 'password', 'secret', 'session_token']);

// No URL fetch, DNS resolution, plugin loading or creator code execution occurs here.
function checkURL(value, label, errors) {
  let url;
  try { url = new URL(value); } catch { errors.push(label + ': invalid URL'); return; }
  if (url.protocol !== 'https:' || url.username || url.password || (url.port && url.port !== '443')) {
    errors.push(label + ': requires HTTPS on port 443 without embedded credentials');
  }
  const host = url.hostname.toLowerCase();
  if (!/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(host) ||
      /^[0-9.]+$/.test(host) ||
      /(?:^|\.)(?:localhost|local|internal|test|invalid)$/.test(host) ||
      host.split('.').some(part => part.startsWith('-') || part.endsWith('-'))) {
    errors.push(label + ': requires a public DNS-style hostname; local/numeric hosts are outside this draft');
  }
  for (const key of url.searchParams.keys()) {
    if (credentialKeys.has(key.toLowerCase())) errors.push(label + ': credential-like query parameter is forbidden');
  }
  return url;
}

function checkJSONBounds(value) {
  const queue = [{ value, depth: 0 }];
  const seen = new Set();
  for (let i = 0; i < queue.length; i++) {
    const { value: item, depth } = queue[i];
    if (depth > MAX_JSON_DEPTH) return ['JSON nesting exceeds draft limit'];
    if (item && typeof item === 'object') {
      if (seen.has(item)) return ['Input must be JSON without object aliases or cycles'];
      seen.add(item);
      for (const [key, child] of Object.entries(item)) {
        if (forbiddenKeys.has(key)) return ['Reserved object key is forbidden'];
        queue.push({ value: child, depth: depth + 1 });
      }
    } else if (typeof item === 'number' && !Number.isFinite(item)) return ['Numbers must be finite'];
    else if (!['string', 'number', 'boolean'].includes(typeof item) && item !== null) return ['Input must contain JSON values only'];
  }
  return [];
}

export function validateDescriptor(descriptor) {
  const errors = checkJSONBounds(descriptor);
  if (errors.length) return { ok: false, errors };
  const serial = JSON.stringify(descriptor);
  if (new TextEncoder().encode(serial).byteLength > MAX_DESCRIPTOR_BYTES) return { ok: false, errors: ['Descriptor exceeds 32 KiB'] };
  if (!checkSchema(descriptor)) {
    return { ok: false, errors: checkSchema.errors.map(e => (e.instancePath || '/') + ': ' + e.message) };
  }
  const ids = new Set();
  for (const capability of descriptor.capabilities) {
    if (ids.has(capability.id)) errors.push('Duplicate capability ID');
    ids.add(capability.id);
  }
  if (descriptor.launch.mode !== 'registered-host') {
    const entry = checkURL(descriptor.launch.url, 'launch.url', errors);
    if (entry && descriptor.launch.mode === 'external-web') {
      const value = descriptor.launch.url;
      // A plain HTTPS origin and its root URL are the same destination. Keep the
      // supplied bytes intact for digest checks, and use URL.href for travel.
      if ((entry.href !== value && entry.origin !== value) || /[\u0000-\u0020\u007f\\]/u.test(value)) {
        errors.push('launch.url: use the complete canonical HTTPS address');
      }
    }
    if (descriptor.launch.mode === 'connected-web') {
      const handoff = checkURL(descriptor.launch.handoffUrl, 'launch.handoffUrl', errors);
      if (entry && handoff && entry.origin !== handoff.origin) errors.push('Handoff and entry must use the same registered origin');
      for (const id of ['org.mxt8.visit-handoff', 'org.mxt8.return']) {
        if (!descriptor.capabilities.some(c => c.id === id && c.major === 1 && c.required)) {
          errors.push('Connected-web requires ' + id + ' major 1');
        }
      }
    }
  }
  return { ok: errors.length === 0, errors };
}

export function parseDescriptor(text) {
  if (typeof text !== 'string' || new TextEncoder().encode(text).byteLength > MAX_DESCRIPTOR_BYTES) {
    return { ok: false, errors: ['Descriptor must be UTF-8 JSON of at most 32 KiB'] };
  }
  let descriptor;
  text = text.replace(/^\uFEFF/, '');
  try { descriptor = JSON.parse(text); } catch { return { ok: false, errors: ['Invalid JSON'] }; }
  // JSON.parse accepts duplicate keys. Reject them before cross-runtime exchange,
  // including equivalent escaped keys. Syntax has already been checked above.
  const objects = [];
  for (const match of text.matchAll(/"(?:\\.|[^"\\])*"|[{}\[\]]/g)) {
    const token = match[0];
    if (token === '{') objects.push(new Set());
    else if (token === '[') objects.push(null);
    else if (token === '}' || token === ']') objects.pop();
    else if (token.startsWith('"') && text.slice(match.index + token.length).trimStart().startsWith(':')) {
      const key = JSON.parse(token), keys = objects.at(-1);
      if (keys?.has(key)) return { ok: false, errors: ['Duplicate JSON object key'] };
      keys?.add(key);
    }
  }
  const result = validateDescriptor(descriptor);
  if (!result.ok) return result;
  return { ok: true, descriptor };
}

// Pure negotiation example only. The supported set must come from trusted adapter registration.
// This function does not verify a creator's claims and does not issue access grants.
export function negotiateCapabilities(descriptor, supported) {
  const result = validateDescriptor(descriptor);
  if (!result.ok) throw new Error('Invalid descriptor');
  if (!Array.isArray(supported) || supported.some(c => !c || typeof c.id !== 'string' || !Number.isInteger(c.major) || c.major < 1)) {
    throw new Error('Invalid supported capability set');
  }
  const keys = new Set(supported.map(c => c.id + '@' + c.major));
  const accepted = [], ignoredOptional = [], unsupportedRequired = [];
  for (const capability of descriptor.capabilities) {
    if (keys.has(capability.id + '@' + capability.major)) accepted.push(capability.id);
    else if (capability.required) unsupportedRequired.push(capability.id);
    else ignoredOptional.push(capability.id);
  }
  return { compatible: unsupportedRequired.length === 0, accepted, ignoredOptional, unsupportedRequired };
}

