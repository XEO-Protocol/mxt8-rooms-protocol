import { open } from 'node:fs/promises';
import { MAX_DESCRIPTOR_BYTES } from '../runtime/descriptor.mjs';

export async function readDescriptorFile(path) {
  const file = await open(path, 'r');
  try {
    const stat = await file.stat();
    if (!stat.isFile() || stat.size > MAX_DESCRIPTOR_BYTES)
      throw Error('Requires a regular descriptor file of at most 32 KiB');
    const bytes = Buffer.alloc(MAX_DESCRIPTOR_BYTES + 1);
    let used = 0;
    while (used < bytes.length) {
      const { bytesRead } = await file.read(bytes, used, bytes.length - used, used);
      if (!bytesRead) break;
      used += bytesRead;
    }
    if (used > MAX_DESCRIPTOR_BYTES) throw Error('Descriptor exceeds 32 KiB');
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes.subarray(0, used));
  } finally {
    await file.close();
  }
}
