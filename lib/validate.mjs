import { createHash } from 'node:crypto';
import { parseDescriptor } from '../runtime/descriptor.mjs';
export { validateDescriptor, negotiateCapabilities, MAX_DESCRIPTOR_BYTES, MAX_JSON_DEPTH } from '../runtime/descriptor.mjs';

export function validateText(text) {
  const result = parseDescriptor(text);
  if (!result.ok) return result;
  return {
    ...result,
    status: 'offline-descriptor-checks-passed',
    descriptorFileSha256: createHash('sha256').update(text, 'utf8').digest('hex'),
    limitations: ['No origin ownership, network, runtime, content-safety, rights, billing or publication check']
  };
}
