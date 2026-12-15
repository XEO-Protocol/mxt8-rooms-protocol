import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { negotiateCapabilities, validateText } from '../lib/validate.mjs';
import { createChat } from '../examples/chat/model.mjs';

const acceptSample = ({ text }) => text; // Synthetic text only.
const space = options => createChat({ profile: 'space', processText: acceptSample, ...options });
const personal = () => space({ profile: 'personal' });
const empty = { rows: [], bubbles: [] };

test('declaring chat never makes a direct door require it', () => {
  const place = JSON.parse(readFileSync(new URL('../examples/personal-room.json', import.meta.url)));
  for (const file of ['spec/CHAT.md', 'rfcs/0001-roommate.md']) {
    const page = readFileSync(new URL('../' + file, import.meta.url), 'utf8');
    place.capabilities.push(JSON.parse(page.split('```json')[1].split('```')[0]));
  }
  assert.equal(validateText(JSON.stringify(place)).directPortal, true);
  const result = negotiateCapabilities(place, []);
  assert.equal(result.compatible, true);
  assert.deepEqual(result.ignoredOptional, ['org.mxt8.chat', 'org.mxt8.roommate']);
});

test('same accepted message in both views, recipient filtering, no old or cross-instance lines', () => {
  const room = space({ processText: ({ to, text }) => to === 'b' ? 'Reviewed' : to === 'd' ? null : text });
  const a = room.admit('a'), b = room.admit('b'), d = room.admit('d'), elsewhere = space().admit('b');
  const id = a.send({ key: '1', text: 'Meet at the tree' });
  assert.equal(a.view().rows[0].text, 'Meet at the tree');
  const { rows, bubbles } = b.view();
  assert.deepEqual(rows, bubbles);
  assert.equal(rows[0].id, id);
  assert.equal(rows[0].text, 'Reviewed');
  assert.deepEqual(d.view(), empty);
  assert.deepEqual(elsewhere.view(), empty);
  assert.deepEqual(room.admit('late').view(), empty);
  a.leave();
  assert.equal(b.view().rows.length, 1);
  assert.deepEqual(b.view().bubbles, []);
  b.leave();
  assert.deepEqual(b.view(), empty);
  assert.equal(b.send({ key: '1', text: 'Too late' }), 'denied');
  assert.deepEqual(room.admit('return').view(), empty);
});

test('only a bound sender, valid text and a working host policy can create a line', () => {
  const room = space(), a = room.admit('a');
  for (const input of [null, { key: '1', text: 'Hi', role: 'owner' }, { key: '1', text: 'Hi', to: 'guide' },
    ...[' ', 'x'.repeat(281), '\udc00', 42].map(text => ({ key: '1', text }))]) {
    assert.equal(a.send(input), 'denied');
  }
  assert.deepEqual(a.view(), empty);
  for (const processText of [undefined, () => null, ({ to, text }) => {
    if (to === 'b') throw Error('Policy unavailable');
    return text;
  }]) {
    const host = space({ processText }), first = host.admit('a'), second = host.admit('b');
    assert.equal(first.send({ key: '1', text: 'Hi' }), 'denied');
    assert.deepEqual(first.view(), empty);
    assert.deepEqual(second.view(), empty);
  }
});

test('bounded visit history, per-speaker bubble expiry, removal and retries', () => {
  let time = 0;
  const host = space({ now: () => time }), a = host.admit('a'), b = host.admit('b');
  for (let i = 1; i <= 51; ++i) a.send({ key: String(i), text: String(i) });
  assert.equal(b.view().rows.length, 50);
  assert.equal(b.view().rows[0].seq, 2);
  assert.deepEqual(b.view().bubbles.map(row => row.text), ['50', '51']);
  time = 1;
  const line = { key: '1', text: 'My turn' };
  const id = b.send(line);
  assert.equal(b.send(line), id);
  assert.equal(b.send({ ...line, text: 'Different' }), 'conflict');
  assert.equal(a.view().bubbles.length, 3);
  time = 8000;
  assert.deepEqual(a.view().bubbles.map(row => row.id), [id]);
  host.remove(id);
  assert.equal(b.send(line), id);
  assert.ok(!a.view().rows.some(row => row.id === id));
  assert.deepEqual(b.view().bubbles, []);
});

test('mute hides a speaker locally, block stops both directions and peers remain independent', () => {
  const host = personal(), a = host.admit('a'), b = host.admit('b'), c = host.admit('c');
  a.send({ key: '1', text: 'Hello' });
  b.mute('a');
  assert.deepEqual(b.view(), empty);
  b.send({ key: '1', text: 'Hi' });
  assert.equal(a.view().rows.length, 2);
  b.block('a');
  a.send({ key: '2', text: 'Hello again' });
  b.send({ key: '2', text: 'Bye' });
  assert.deepEqual(a.view().rows.map(row => row.speaker), ['a', 'a']);
  assert.deepEqual(b.view().bubbles.map(row => row.speaker), ['b', 'b']);
  assert.equal(c.view().rows.length, 4);
});

test('a place guide is private, has no personal mailbox and receives no ordinary mentions', async () => {
  const host = space(), a = host.admit('a'), other = host.admit('b');
  let calls = 0;
  host.assistant(() => { calls++; return 'Gate 02'; });
  a.send({ key: '1', text: '@guide where is the exit?' });
  assert.equal(calls, 0);
  assert.deepEqual(await a.ask('Where is the exit?'), { role: 'guide', text: 'Gate 02' });
  assert.equal(calls, 1);
  assert.equal(a.view().rows.length, 1);
  assert.deepEqual(other.view(), a.view());
  assert.throws(() => host.address('artist'));
  assert.equal(a.previewLetter('Hi'), undefined);
  a.leave();
  assert.equal(await a.ask('Again?'), undefined);
});

test('Roommate is opt-in and replies cannot outlive the grant or visitor', async () => {
  const host = personal(), a = host.admit('a'), other = host.admit('b');
  assert.throws(() => host.assistant(() => 'No owner'));
  host.address('artist');
  assert.equal(await a.ask('A3?'), undefined);
  host.assistant(() => 'Ask about a print');
  assert.equal(a.previewLetter('No mailbox'), undefined);
  assert.deepEqual(await a.ask('A3?'), { role: 'roommate', text: 'Ask about a print' });
  assert.deepEqual(a.view(), empty);
  assert.deepEqual(other.view(), empty);
  for (const stop of [() => host.assistant(null), () => a.leave()]) {
    const { promise, resolve } = Promise.withResolvers();
    host.assistant(() => promise);
    const pending = a.ask('More?');
    stop();
    resolve('Expired answer');
    assert.equal(await pending, undefined);
  }
  assert.deepEqual(host.letters(), []);
});

test('Letters need an exact, current one-time preview and work without a Roommate', () => {
  let time = 0;
  const host = space({ profile: 'personal', now: () => time }), a = host.admit('a'), b = host.admit('b');
  host.address('artist', { letters: true });
  const preview = a.previewLetter('A3 prints?');
  assert.deepEqual(host.letters(), []);
  assert.throws(() => { preview.to = 'other'; });
  assert.equal(preview.confirm(), preview.confirm());
  assert.deepEqual(host.letters(), [{ id: 'letter-1', from: 'a', to: 'artist', text: 'A3 prints?' }]);
  const old = a.previewLetter('Another');
  host.address('new-owner', { letters: true });
  assert.equal(old.confirm(), 'denied');
  const late = a.previewLetter('Expired');
  time = 60000;
  assert.equal(late.confirm(), 'denied');
  const left = a.previewLetter('After departure');
  a.leave();
  assert.equal(left.confirm(), 'denied');
  assert.equal(host.letters().length, 1);
  assert.equal(b.letters, undefined);
  assert.deepEqual(b.view(), empty);
});

test('a block or a change of owner stops private contact even during a reply', async () => {
  const host = personal(), guest = host.admit('guest'), artist = host.admit('artist');
  host.address('artist', { letters: true });
  host.assistant(() => 'A3');
  const pending = guest.ask('Print size?');
  const letter = guest.previewLetter('A3?');
  artist.block('guest');
  artist.leave();
  assert.equal(letter.confirm(), 'denied');
  assert.equal(await pending, undefined);
  assert.equal(guest.previewLetter('Again?'), undefined);
  host.address('new-owner');
  assert.equal(await guest.ask('Old grant?'), undefined);
  assert.deepEqual(host.letters(), []);
});

test('removing a newer message cannot resurface a retired bubble', () => {
  const host = space(), a = host.admit('a'), b = host.admit('b');
  const ids = ['1','2','3'].map(key => a.send({ key, text: key }));
  host.remove(ids[2]);
  assert.deepEqual(b.view().bubbles.map(row => row.text), ['2']);
  assert.deepEqual(b.view().rows.map(row => row.text), ['1','2']);
});
