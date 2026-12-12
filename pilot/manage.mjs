import { parseArgs } from 'node:util';
import { readDescriptorFile } from '../lib/descriptor-file.mjs';
import { checkDNS, checkFile } from '../runtime/http.mjs';
import { myPlaces, mutate } from '../runtime/registry.mjs';
import { openPilotStore } from './sqlite.mjs';

const usage = `node pilot/manage.mjs list
node pilot/manage.mjs create FILE
node pilot/manage.mjs edit ID GENERATION FILE
node pilot/manage.mjs verify ID GENERATION
node pilot/manage.mjs verify-file ID GENERATION
node pilot/manage.mjs renew ID GENERATION
node pilot/manage.mjs publish ID GENERATION DIGEST link|public
node pilot/manage.mjs withdraw ID GENERATION
Append --key=UUID to replay the same command within 24 hours.`;
let db;
try {
  const {
    positionals: [action, ...args],
    values,
  } = parseArgs({ allowPositionals: true, options: { key: { type: 'string' } } });
  const counts = { list: 0, create: 1, edit: 3, verify: 2, 'verify-file': 2, renew: 2, publish: 4, withdraw: 2 };
  if (!Object.hasOwn(counts, action) || args.length !== counts[action]) throw Error(usage);
  db = openPilotStore();
  const owner = 'local:builder';
  if (action === 'list') {
    console.log(JSON.stringify(myPlaces(db, owner), null, 2));
  } else {
    const id = action === 'create' ? undefined : args[0];
    const input = id ? { generation: Number(args[1]) } : {};
    if (action === 'create' || action === 'edit')
      input.descriptorText = await readDescriptorFile(args.at(-1));
    if (action === 'publish') Object.assign(input, { digest: args[2], audience: args[3] });
    const key = values.key ?? crypto.randomUUID();
    const place = await mutate(db, { action, id, input, owner, key, verifyDNS: checkDNS, verifyFile: checkFile });
    console.log(JSON.stringify({ registry: 'local', key, place }, null, 2));
  }
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
} finally {
  db?.close();
}
