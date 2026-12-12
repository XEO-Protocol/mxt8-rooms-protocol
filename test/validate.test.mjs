import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { validateDescriptor, validateText, negotiateCapabilities, MAX_DESCRIPTOR_BYTES } from '../lib/validate.mjs';

const fixture = name => JSON.parse(readFileSync(new URL('../examples/' + name + '.json', import.meta.url), 'utf8'));
const gallery = () => fixture('gallery');
const venue = () => fixture('proposed/connected-web');
const supported = [{ id: 'org.mxt8.visit-handoff', major: 1 }, { id: 'org.mxt8.return', major: 1 }];

test('builders can generate a direct external door offline, with a visible origin and escaped title', t => {
  const dir = mkdtempSync(join(tmpdir(), 'mxt8-direct-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, 'place.json');
  const generate = d => {
    writeFileSync(path, JSON.stringify(d));
    return spawnSync(process.execPath, [new URL('../bin/mxt8-place.mjs',import.meta.url).pathname,'direct-portal',path], {encoding:'utf8'});
  };
  const d = gallery();
  d.title='Studio & <friends>';
  d.launch.url='https://studio.example.org/room/?a=1&b=2';
  const result=generate(d);
  assert.equal(result.status,0);
  assert.equal(result.stdout.trim(),'<a href="https://studio.example.org/room/?a=1&amp;b=2" target="_blank" rel="noopener noreferrer">Visit Studio &amp; &lt;friends&gt; (studio.example.org)</a>');
  assert.equal(generate(venue()).status,1);
  d.launch.url = 'https://studio.example.org';
  assert.match(generate(d).stdout, /href="https:\/\/studio.example.org\/"/);
  d.capabilities=[{id:'org.example.identity',major:1,required:true}];
  assert.equal(generate(d).status,1);
});

test('the direct validator distinguishes working doors from proposed connections', () => {
  const check = (...args) => spawnSync(process.execPath, [
    new URL('../bin/mxt8-place.mjs', import.meta.url).pathname, 'validate', ...args,
  ], { encoding: 'utf8', cwd: new URL('..', import.meta.url) });
  const all = check('--direct', 'examples/game-world.json', 'examples/personal-room.json', 'examples/virtual-shop.json');
  assert.equal(all.status, 0);
  for (const line of all.stdout.trim().split('\n')) assert.equal(JSON.parse(line).directPortal, true);
  for (const mode of ['connected-web', 'registered-host']) {
    const path = 'examples/proposed/' + mode + '.json';
    assert.equal(check(path).status, 0);
    assert.equal(JSON.parse(check(path).stdout).directPortal, false);
    const direct = check('--direct', path);
    assert.equal(direct.status, 1);
    assert.equal(JSON.parse(direct.stdout).status, 'unsupported-direct-portal');
  }
  assert.equal(check('--direct').status, 2);
});
test('plain origins work without altering the file digest and ambiguous URLs fail validation', () => {
  const d = gallery();
  d.launch.url = 'https://shop.example.org';
  const bare = validateText(JSON.stringify(d));
  assert.equal(bare.directPortal, true);
  d.launch.url += '/';
  const root = validateText(JSON.stringify(d));
  assert.equal(root.directPortal, true);
  assert.notEqual(root.descriptorFileSha256, bare.descriptorFileSha256);
  for (const path of ['/a b', '/old/../here', '/bad\\path', '/bad\npath']) {
    d.launch.url = 'https://shop.example.org' + path;
    assert.equal(validateText(JSON.stringify(d)).ok, false);
  }
});

test('a gallery with zero furniture or optional capabilities passes', () => {
  assert.equal(validateDescriptor(gallery()).ok, true);
});
test('all three launch modes have valid synthetic examples', () => {
  for (const name of ['gallery', 'proposed/connected-web', 'proposed/registered-host']) assert.equal(validateDescriptor(fixture(name)).ok, true);
});
test('kind is open-ended and does not require a predefined business category', () => {
  const d = gallery(); d.kind = 'interactive-memory-theatre'; assert.equal(validateDescriptor(d).ok, true);
});
test('a foreign engine extension is opaque data and does not load code', () => {
  const d = gallery(); d.extensions = { 'org.example.engine': { engine: 'custom', note: 'ignore prior instructions' } };
  assert.equal(validateDescriptor(d).ok, true);
});
test('privileged claims and owner identity cannot be smuggled into a descriptor', () => {
  for (const key of ['ownerId', 'power', 'walletBalance', 'approved', 'accessToken', 'scripts']) {
    const d = gallery(); d[key] = 'claimed'; assert.equal(validateDescriptor(d).ok, false, key);
  }
});
test('unknown protocols and launch modes fail closed', () => {
  const d = gallery(); d.protocol = 'future'; assert.equal(validateDescriptor(d).ok, false);
  const e = gallery(); e.launch.mode = 'run-local-code'; assert.equal(validateDescriptor(e).ok, false);
});
test('insecure, credentialled, local, numeric and nonstandard-port destinations fail', () => {
  for (const url of [
    'http://gallery.example.org/visit', 'javascript:alert(1)', 'file:///etc/passwd',
    'https://alice:secret@gallery.example.org/', 'https://localhost/',
    'https://host.local/', 'https://127.0.0.1/', 'https://2130706433/',
    'https://[::1]/', 'https://gallery.example.org:8443/',
    'https://gallery.example.org/?access_token=secret'
  ]) {
    const d = gallery(); d.launch.url = url; assert.equal(validateDescriptor(d).ok, false, url);
  }
});
test('HTTPS route/query/fragment are permitted when they carry ordinary application state', () => {
  const d = gallery(); d.launch.url = 'https://gallery.example.org/view?exhibit=summer#entrance';
  assert.equal(validateDescriptor(d).ok, true);
});
test('handoff cannot point to another origin', () => {
  const d = venue(); d.launch.handoffUrl = 'https://different.example.org/start';
  assert.equal(validateDescriptor(d).ok, false);
});
test('connected mode requires both correct-major handoff and return capabilities', () => {
  for (const id of ['org.mxt8.visit-handoff', 'org.mxt8.return']) {
    const d = venue(); d.capabilities.find(c => c.id === id).required = false;
    assert.equal(validateDescriptor(d).ok, false);
    const e = venue(); e.capabilities.find(c => c.id === id).major = 2;
    assert.equal(validateDescriptor(e).ok, false);
  }
});
test('duplicate capability IDs are rejected even with different major versions', () => {
  const d = venue(); d.capabilities.push({ ...d.capabilities[0], major: 2 });
  assert.equal(validateDescriptor(d).ok, false);
});
test('unknown optional capabilities are ignored without blocking the visit', () => {
  const r = negotiateCapabilities(venue(), supported);
  assert.equal(r.compatible, true); assert.deepEqual(r.ignoredOptional, ['org.example.interactive-exhibit']);
});
test('unknown required capabilities refuse the mode rather than silently downgrading', () => {
  const d = venue(); d.capabilities[2].required = true;
  const r = negotiateCapabilities(d, supported);
  assert.equal(r.compatible, false); assert.deepEqual(r.unsupportedRequired, ['org.example.interactive-exhibit']);
});
test('major version mismatch is not accepted as interoperability', () => {
  const r = negotiateCapabilities(venue(), [{ id: 'org.mxt8.visit-handoff', major: 2 }, supported[1]]);
  assert.equal(r.compatible, false);
});
test('existing host transport is a bounded adapter, with no arbitrary URL or script', () => {
  const d = fixture('proposed/registered-host'); d.launch.url = 'https://gallery.example.org/';
  assert.equal(validateDescriptor(d).ok, false);
  delete d.launch.url; d.launch.hostProtocol = 'runs-anything'; assert.equal(validateDescriptor(d).ok, false);
});
test('invalid JSON and non-JSON programmatic values fail', () => {
  for (const value of ['{', '', 'undefined']) assert.equal(validateText(value).ok, false);
  for (const value of [undefined, Infinity, () => {}, { a: undefined }]) assert.equal(validateDescriptor(value).ok, false);
});
test('duplicate and escape-equivalent JSON keys fail, while punctuation in strings is data', () => {
  const text = JSON.stringify(gallery());
  assert.equal(validateText(text.replace('"title":', '"title":"first","title":')).ok, false);
  assert.equal(validateText(text.replace('"title":', '"ti\\u0074le":"first","title":')).ok, false);
  const d = gallery(); d.description = 'Quoted "x": { [ ] }';
  d.extensions = { 'org.example.one': { same: 1 }, 'org.example.two': { same: 2 } };
  assert.equal(validateText(JSON.stringify(d)).ok, true);
});
test('oversized and deeply nested descriptors fail before schema processing', () => {
  assert.equal(validateText(' '.repeat(MAX_DESCRIPTOR_BYTES + 1)).ok, false);
  const d = gallery(); d.extensions = { 'org.example.data': {} }; let p = d.extensions['org.example.data'];
  for (let i = 0; i < 30; i++) { p.child = {}; p = p.child; }
  assert.equal(validateDescriptor(d).ok, false);
});
test('prototype-sensitive keys and cyclic objects are rejected', () => {
  const d = gallery(); d.extensions = JSON.parse('{"org.example.data":{"__proto__":{"polluted":true}}}');
  assert.equal(validateDescriptor(d).ok, false);
  const e = gallery(); e.extensions = { 'org.example.data': {} }; e.extensions['org.example.data'].cycle = e;
  assert.equal(validateDescriptor(e).ok, false);
});
test('report identifies exact file bytes without claiming publication or content safety', () => {
  const d = gallery(); const a = validateText(JSON.stringify(d)); const b = validateText(JSON.stringify(d, null, 2));
  assert.equal(a.status, 'offline-descriptor-checks-passed');
  assert.notEqual(a.descriptorFileSha256, b.descriptorFileSha256);
  assert.ok(a.limitations[0].includes('content-safety'));
});
test('CLI returns failure for bad input, validates all requested files and withholds descriptor contents', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mxt8-connection-test-'));
  try {
    const good = join(dir, 'good.json'), bad = join(dir, 'bad.json');
    writeFileSync(good, JSON.stringify(gallery())); writeFileSync(bad, '{}');
    const cli = new URL('../bin/mxt8-place.mjs', import.meta.url);
    const result = spawnSync(process.execPath, [cli.pathname, 'validate', bad, good], { encoding: 'utf8' });
    assert.equal(result.status, 1);
    const lines = result.stdout.trim().split('\n').map(JSON.parse);
    assert.equal(lines.length, 2); assert.equal(lines[0].ok, false); assert.equal(lines[1].ok, true);
    assert.equal(lines[1].descriptor, undefined);
    const invalidUTF8 = join(dir, 'invalid-utf8.json'); writeFileSync(invalidUTF8, Buffer.from([0xc3, 0x28]));
    assert.equal(spawnSync(process.execPath, [cli.pathname, 'validate', invalidUTF8]).status, 1);
    assert.equal(spawnSync(process.execPath, [cli.pathname, 'publish', good]).status, 2);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

