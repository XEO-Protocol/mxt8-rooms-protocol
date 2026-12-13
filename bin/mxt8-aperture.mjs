#!/usr/bin/env node
import { open } from 'node:fs/promises';
import { agreeOpening } from '../portals/aperture.mjs';
import { clearHalfWidth } from '../portals/walkthrough.mjs';

// Optional offline compatibility check. No place lookup, code loading or network.
async function read(path) {
  const file = await open(path, 'r');
  try {
    const stat = await file.stat();
    if (!stat.isFile() || stat.size > 8192) throw new Error('Expected a local JSON file up to 8192 bytes');
    const bytes = Buffer.alloc(stat.size);
    const { bytesRead } = await file.read(bytes);
    if (bytesRead !== stat.size) throw new Error('Could not read the entire file');
    return JSON.parse(bytes.toString('utf8'));
  } finally { await file.close(); }
}

try {
  const args = process.argv.slice(2);
  if (args.length !== 2) throw new Error('Usage: node bin/mxt8-aperture.mjs local.json far.json');
  const [a, b] = await Promise.all(args.map(read));
  const pair = agreeOpening(a, b);
  const { aperture, source, destination, radius } = pair;
  console.log(JSON.stringify({
    geometryCompatible: true, aperture, source, destination, radius,
    clearLane: 2 * clearHalfWidth(pair, aperture.eye),
  }, null, 2));
} catch (error) {
  console.error(JSON.stringify({ geometryCompatible: false, reason: error.message }));
  process.exitCode = 1;
}
