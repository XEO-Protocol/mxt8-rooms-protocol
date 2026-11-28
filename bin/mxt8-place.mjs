#!/usr/bin/env node
import { readDescriptorFile } from '../lib/descriptor-file.mjs';
import { validateText } from '../lib/validate.mjs';

const [command, ...paths] = process.argv.slice(2);
if (command !== 'validate' || paths.length === 0) {
  console.error('Usage: node bin/mxt8-place.mjs validate <descriptor.json> [descriptor.json ...]');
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

