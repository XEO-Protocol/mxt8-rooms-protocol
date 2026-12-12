#!/usr/bin/env node
import { readDescriptorFile } from '../lib/descriptor-file.mjs';
import { validateText } from '../lib/validate.mjs';

const [command, ...paths] = process.argv.slice(2);
if (command === 'direct-portal' && paths.length === 1) {
  try {
    const result = validateText(await readDescriptorFile(paths[0]));
    if (!result.ok) throw new Error(result.errors.join(', '));
    if (!result.directPortal) throw new Error('Use external-web with no required capabilities for a direct door.');
    const url = new URL(result.descriptor.launch.url);
    const html = value => value.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    console.log(`<a href="${html(url.href)}" target="_blank" rel="noopener noreferrer">Visit ${html(result.descriptor.title)} (${html(url.hostname)})</a>`);
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  }
} else if (command !== 'validate' || paths.length === 0 || (paths[0] === '--direct' && paths.length === 1)) {
  console.error('Usage: node bin/mxt8-place.mjs validate [--direct] <descriptor.json> [...] or direct-portal <descriptor.json>');
  process.exitCode = 2;
} else {
  const direct = paths[0] === '--direct';
  if (direct) paths.shift();
  for (const path of paths) {
    try {
      const text = await readDescriptorFile(path);
      const result = validateText(text);
      const { descriptor: _descriptor, ...report } = result;
      if (direct && result.ok && !result.directPortal) {
        report.ok = false;
        report.status = 'unsupported-direct-portal';
        report.errors = ['Use external-web with no required capabilities for a direct door.'];
      }
      console.log(JSON.stringify({ path, ...report }));
      if (!report.ok) process.exitCode = 1;
    } catch (error) {
      console.log(JSON.stringify({ path, ok: false, errors: [error.code ? 'Cannot read descriptor: ' + error.code : error.message] }));
      process.exitCode = 1;
    }
  }
}

