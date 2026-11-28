#!/usr/bin/env node
import { readDescriptorFile } from '../lib/descriptor-file.mjs';
import { validateText } from '../lib/validate.mjs';
import { externalLinkError } from '../runtime/descriptor.mjs';

const [command, ...paths] = process.argv.slice(2);
if (command === 'direct-portal' && paths.length === 1) {
  try {
    const result = validateText(await readDescriptorFile(paths[0]));
    if (!result.ok || externalLinkError(result.descriptor)) throw new Error('A validated external-web descriptor with compatible capabilities and a canonical HTTPS address is required.');
    const url = new URL(result.descriptor.launch.url);
    const html = value => value.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    console.log(`<a href="${html(url.href)}" target="_blank" rel="noopener noreferrer">Visit ${html(result.descriptor.title)} (${html(url.hostname)})</a>`);
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  }
} else if (command !== 'validate' || paths.length === 0) {
  console.error('Usage: node bin/mxt8-place.mjs validate <descriptor.json> [...] or direct-portal <descriptor.json>');
  process.exitCode = 2;
} else {
  for (const path of paths) {
    try {
      const text = await readDescriptorFile(path);
      const result = validateText(text);
      const { descriptor: _descriptor, ...report } = result;
      console.log(JSON.stringify({ path, ...report }));
      if (!result.ok) process.exitCode = 1;
    } catch (error) {
      console.log(JSON.stringify({ path, ok: false, errors: [error.code ? 'Cannot read descriptor: ' + error.code : error.message] }));
      process.exitCode = 1;
    }
  }
}

