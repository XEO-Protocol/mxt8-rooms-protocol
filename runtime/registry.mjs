import { parseDescriptor, externalLinkError } from './descriptor.mjs';
import { siteProof } from './site-proof.mjs';
import gallery from '../examples/rileys-room-32.json' with { type: 'json' };

export class Problem extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const day = 86_400_000;
export const GALLERY_ID = 'df0b9464-f17c-462d-8d2a-7a29f06249e6';
const maxPlaces = 20;
const pilotOwner = 'operator:rileys-pilot';
export const pilotGallery = gallery;

export async function sha256(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}
function parseExternal(text) {
  const result = parseDescriptor(text);
  if (!result.ok) throw new Problem(422, 'invalid_descriptor');
  const d = result.descriptor;
  const problem = externalLinkError(d);
  if (problem) throw new Problem(422, problem);
  return d;
}

export function setupRegistry(db) {
  db.run(
    'CREATE TABLE IF NOT EXISTS places(id TEXT PRIMARY KEY, owner TEXT NOT NULL, slug TEXT NOT NULL, text TEXT NOT NULL, digest TEXT NOT NULL, generation INTEGER NOT NULL, challenge TEXT NOT NULL, challenge_until INTEGER NOT NULL, verified_until INTEGER NOT NULL DEFAULT 0, active INTEGER, UNIQUE(owner,slug))',
  );
  db.run(
    'CREATE TABLE IF NOT EXISTS editions(place TEXT NOT NULL, version INTEGER NOT NULL, text TEXT NOT NULL, digest TEXT NOT NULL, audience TEXT NOT NULL, authority TEXT NOT NULL, valid_until INTEGER NOT NULL, PRIMARY KEY(place,version))',
  );
  db.run('CREATE INDEX IF NOT EXISTS listed_editions ON editions(audience,place,version)');
  db.run(
    'CREATE TABLE IF NOT EXISTS commands(owner TEXT NOT NULL, key TEXT NOT NULL, fingerprint TEXT NOT NULL, result TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(owner,key))',
  );
  db.run('CREATE INDEX IF NOT EXISTS command_expiry ON commands(at)');
  db.run('CREATE TABLE IF NOT EXISTS suspended(place TEXT PRIMARY KEY)');
  // Older deployments only understand DNS. Keep file proofs separate so they
  // can never be mistaken for DNS control after a rollback.
  db.run('CREATE TABLE IF NOT EXISTS file_proofs(place TEXT PRIMARY KEY, challenge TEXT NOT NULL, valid_until INTEGER NOT NULL)');
  db.run(
    'CREATE TABLE IF NOT EXISTS erasure_fences(principal_hash TEXT PRIMARY KEY, until_ms INTEGER NOT NULL)',
  );
}

// An account deletion can overlap an already-admitted create or DNS check.
// Fence those requests during the gateway's retry window without retaining the account ID.
export async function eraseOwner(db, owner, now = Date.now()) {
  if (typeof owner !== 'string' || !owner || owner === pilotOwner)
    throw new Problem(400, 'invalid_owner');
  const tag = await sha256(owner);
  db.atomic(() => {
    db.run('DELETE FROM erasure_fences WHERE until_ms<=?', now);
    db.run('INSERT OR REPLACE INTO erasure_fences VALUES(?,?)', tag, now + day);
    db.run('DELETE FROM suspended WHERE place IN (SELECT id FROM places WHERE owner=?)', owner);
    db.run('DELETE FROM file_proofs WHERE place IN (SELECT id FROM places WHERE owner=?)', owner);
    db.run('DELETE FROM editions WHERE place IN (SELECT id FROM places WHERE owner=?)', owner);
    db.run('DELETE FROM places WHERE owner=?', owner);
    db.run('DELETE FROM commands WHERE owner=?', owner);
  });
}

export async function installGallery(db) {
  const text = JSON.stringify(pilotGallery, null, 2) + '\n';
  const digest = await sha256(text);
  db.atomic(() => {
    if (db.rows('SELECT id FROM places WHERE id=?', GALLERY_ID).length) return;
    db.run(
      'INSERT INTO places(id,owner,slug,text,digest,generation,challenge,challenge_until,active) VALUES(?,?,?,?,?,1,?,0,1)',
      GALLERY_ID,
      pilotOwner,
      pilotGallery.slug,
      text,
      digest,
      '',
    );
    db.run(
      'INSERT INTO editions VALUES(?,1,?,?,?, ?,0)',
      GALLERY_ID,
      text,
      digest,
      'public',
      'operator-listed',
    );
  });
}
function profile(row) {
  const d = readEdition(row.text);
  return {
    id: row.place,
    version: row.version,
    digest: row.digest,
    title: d.title,
    kind: d.kind,
    description: d.description || '',
    origin: new URL(d.launch.url).origin,
    mode: d.launch.mode,
    authority: row.authority,
    audience: row.audience,
    capabilities: [],
    cost: { state: 'not-required', maximumPower: 0 },
    href: '/places/' + row.place,
    enter: '/places/' + row.place + '/enter?v=' + row.version,
  };
}
const readEdition = (text) => JSON.parse(text.replace(/^\uFEFF/, ''));
const published =
  'SELECT e.*,p.owner FROM places p JOIN editions e ON e.place=p.id AND e.version=p.active WHERE (e.valid_until=0 OR e.valid_until>?) AND NOT EXISTS (SELECT 1 FROM suspended s WHERE s.place=p.id)';
export async function setSuspended(db, { id, suspended, owner, key, clock = Date.now }) {
  checkKey(key);
  const fingerprint = await sha256(JSON.stringify(['moderation', id, suspended]));
  return db.atomic(() => {
    const replay = previous(db, owner, key, fingerprint);
    if (replay) return replay;
    if (!db.rows('SELECT id FROM places WHERE id=?', id).length)
      throw new Problem(404, 'place_unavailable');
    if (suspended) db.run('INSERT OR IGNORE INTO suspended VALUES(?)', id);
    else db.run('DELETE FROM suspended WHERE place=?', id);
    return receipt(db, owner, key, fingerprint, { id, suspended }, clock());
  });
}
function publicPage(db, now, after, query = '') {
  const base = published + ' AND e.audience=? AND e.place>?';
  const end = ' ORDER BY e.place LIMIT 51';
  if (!query) return db.rows(base + end, now, 'public', after);
  // Only public display fields are searchable. A descriptor may contain opaque extension data.
  const field = name => `COALESCE(json_extract(ltrim(e.text,char(65279)), '$.${name}'), '')`;
  const visibleText = ['title','kind','description'].map(field).join(" || ' ' || ");
  return db.rows(base + ' AND instr(lower(' + visibleText + '),lower(?))>0' + end, now, 'public', after, query);
}
const eligible = (row, allowed) =>
  allowed === null || row.owner === pilotOwner || allowed.includes(row.owner);
// Only the private application binding can ask which accounts need a live eligibility check.
export function publicOwners(db, requestUrl, now) {
  const url = new URL(requestUrl);
  const match = /^\/(?:api\/)?places(?:\/([a-f0-9-]{36})(?:\/enter)?)?$/.exec(url.pathname);
  const query = (url.searchParams.get('q') || '').trim();
  if (!match || query.length > 100) return [];
  const rows = match[1]
    ? db.rows(published + ' AND p.id=?', now, match[1])
    : publicPage(db, now, url.searchParams.get('after') || '',query).slice(0, 50);
  return [...new Set(rows.map((row) => row.owner).filter((owner) => owner !== pilotOwner))];
}
export function listPublic(db, now, after = '', allowed = null, query = '') {
  const rows = publicPage(db, now, after, query);
  const slice = rows.slice(0, 50);
  return {
    places: slice.filter((row) => eligible(row, allowed)).map(profile),
    next: rows.length > 50 ? slice.at(-1).place : null,
  };
}
export function resolve(db, id, now, version, allowed = null) {
  const [row] = db.rows(published + ' AND p.id=?', now, id);
  if (!row || !eligible(row, allowed)) throw new Problem(404, 'place_unavailable');
  if (version !== undefined && String(row.version) !== version) throw new Problem(409, 'place_changed');
  return { place: profile(row), target: new URL(readEdition(row.text).launch.url).href };
}
const owned = `SELECT p.*, e.digest AS live_digest, e.audience, e.valid_until, e.authority,
  e.text AS live_text, s.place AS suspended, f.valid_until AS file_until
  FROM places p LEFT JOIN editions e ON e.place=p.id AND e.version=p.active
  LEFT JOIN suspended s ON s.place=p.id
  LEFT JOIN file_proofs f ON f.place=p.id AND f.challenge=p.challenge
  WHERE p.owner=?`;
function ownRow(db, owner, id) {
  const [row] = db.rows(owned + ' AND p.id=?', owner, id);
  if (!row) throw new Problem(404, 'place_unavailable');
  return row;
}
function ownerView(row, now) {
  const d = readEdition(row.text);
  const expired = row.valid_until > 0 && row.valid_until <= now;
  const status = row.suspended ? 'suspended' : !row.active ? 'draft' : expired ? 'expired' : 'published';
  const verifiedUntil = row.file_until || row.verified_until;
  return {
    id: row.id,
    slug: row.slug,
    generation: row.generation,
    digest: row.digest,
    descriptor: d,
    descriptorText: row.text,
    status,
    publishedVersion: status === 'published' ? row.active : null,
    publication: row.active ? {
      version: row.active,
      audience: row.audience,
      expiresAt: row.valid_until,
      authority: row.authority,
      digest: row.live_digest,
      url: readEdition(row.live_text).launch.url,
    } : null,
    verifiedUntil,
    verifiedBy: verifiedUntil > now ? (row.file_until ? 'file-verified' : 'dns-verified') : null,
    challengeUntil: row.challenge_until,
    dns: { name: '_mxt8-place.' + new URL(d.launch.url).hostname, value: row.challenge },
    file: siteProof(d.launch.url, row.id, row.challenge),
  };
}
export function myPlaces(db, owner, now = Date.now()) {
  return db.rows(owned + ' ORDER BY p.slug', owner).map(row => ownerView(row, now));
}
function previous(db, owner, key, fingerprint) {
  const [row] = db.rows('SELECT fingerprint,result FROM commands WHERE owner=? AND key=?', owner, key);
  if (!row) return null;
  if (row.fingerprint !== fingerprint) throw new Problem(409, 'idempotency_conflict');
  return JSON.parse(row.result);
}
function checkKey(key) {
  if (typeof key !== 'string' || !/^[a-zA-Z0-9_-]{16,100}$/.test(key))
    throw new Problem(400, 'idempotency_key_required');
}
function receipt(db, owner, key, fingerprint, result, now) {
  db.run(
    'DELETE FROM commands WHERE rowid IN (SELECT rowid FROM commands WHERE at<? LIMIT 128)',
    now - day,
  );
  db.run('INSERT INTO commands VALUES(?,?,?,?,?)', owner, key, fingerprint, JSON.stringify(result), now);
  return result;
}

// The adapter derives owner from the authenticated account. Network I/O happens outside
// the transaction. Rechecking generation afterwards fences edits and simultaneous requests.
export async function mutate(db, { owner, key, action, id, input, verifyDNS, verifyFile, clock = Date.now }) {
  if (!owner || owner === pilotOwner) throw new Problem(401, 'sign_in_required');
  checkKey(key);
  const fields = {
    create: ['descriptorText'],
    edit: ['descriptorText', 'generation'],
    verify: ['generation'],
    'verify-file': ['generation'],
    renew: ['generation'],
    publish: ['generation', 'digest', 'audience'],
    withdraw: ['generation'],
  }[action];
  if (
    !Array.isArray(fields) ||
    !input ||
    typeof input !== 'object' ||
    Array.isArray(input) ||
    Object.keys(input).length !== fields.length ||
    !fields.every((k) => Object.hasOwn(input, k))
  )
    throw new Problem(400, 'invalid_request');
  if (action !== 'create' && (!Number.isSafeInteger(input.generation) || input.generation < 1))
    throw new Problem(400, 'invalid_generation');
  const fingerprint = await sha256(JSON.stringify([action, id, fields.map((k) => input[k])]));
  const ownerHash = await sha256(owner);
  const replay = previous(db, owner, key, fingerprint);
  if (replay) return replay;
  let descriptor, digest;
  if (action === 'create' || action === 'edit') {
    descriptor = parseExternal(input.descriptorText);
    digest = await sha256(input.descriptorText);
  }
  function current() {
    const row = ownRow(db, owner, id);
    if (row.generation !== input.generation) throw new Problem(409, 'revision_conflict');
    return row;
  }
  const checking = action === 'verify' || action === 'verify-file';
  if (checking) {
    const row = current();
    if (row.challenge_until <= clock()) throw new Problem(410, 'challenge_expired');
    const { dns, file } = ownerView(row, clock());
    if (action === 'verify-file') {
      if (!file || !verifyFile) throw new Problem(422, 'file_check_unavailable');
      if (!(await verifyFile(file))) throw new Problem(422, 'file_proof_missing');
    } else if (!(await verifyDNS(dns.name, dns.value))) {
      throw new Problem(422, 'dns_proof_missing');
    }
  }
  return db.atomic(() => {
    const cached = previous(db, owner, key, fingerprint);
    if (cached) return cached;
    const now = clock();
    if (
      db.rows('SELECT 1 FROM erasure_fences WHERE principal_hash=? AND until_ms>?', ownerHash, now)
        .length
    )
      throw new Problem(403, 'account_unavailable');
    db.run('DELETE FROM erasure_fences WHERE until_ms<=?', now);
    let placeId = id;
    if (action === 'create') {
      if (db.rows('SELECT COUNT(*) AS n FROM places WHERE owner=?', owner)[0].n >= maxPlaces)
        throw new Problem(429, 'place_limit');
      if (db.rows('SELECT id FROM places WHERE owner=? AND slug=?', owner, descriptor.slug).length)
        throw new Problem(409, 'slug_in_use');
      placeId = crypto.randomUUID();
      db.run(
        'INSERT INTO places(id,owner,slug,text,digest,generation,challenge,challenge_until) VALUES(?,?,?,?,?,1,?,?)',
        placeId,
        owner,
        descriptor.slug,
        input.descriptorText,
        digest,
        'mxt8-place=' + crypto.randomUUID(),
        now + day,
      );
    } else {
      const row = current();
      if (action === 'edit' || action === 'renew') {
        if (action === 'edit' && descriptor.slug !== row.slug) throw new Problem(422, 'slug_changed');
        db.run('DELETE FROM file_proofs WHERE place=?', id);
        db.run(
          'UPDATE places SET text=?,digest=?,generation=generation+1,challenge=?,challenge_until=?,verified_until=0 WHERE id=?',
          input.descriptorText ?? row.text,
          digest ?? row.digest,
          'mxt8-place=' + crypto.randomUUID(),
          now + day,
          id,
        );
      } else if (checking) {
        if (row.challenge_until <= now) throw new Problem(410, 'challenge_expired');
        const until = now + 30 * day;
        if (action === 'verify-file') {
          db.run('INSERT OR REPLACE INTO file_proofs VALUES(?,?,?)', id, row.challenge, until);
        } else {
          db.run('DELETE FROM file_proofs WHERE place=?', id);
        }
        db.run(
          'UPDATE places SET verified_until=?,generation=generation+1 WHERE id=?',
          action === 'verify' ? until : 0,
          id,
        );
      } else if (action === 'publish') {
        if (db.rows('SELECT place FROM suspended WHERE place=?', id).length)
          throw new Problem(403, 'place_suspended');
        if (!['public', 'link'].includes(input.audience) || input.digest !== row.digest)
          throw new Problem(409, 'publication_changed');
        const { verifiedBy, verifiedUntil } = ownerView(row, now);
        if (!verifiedBy) throw new Problem(403, 'origin_proof_required');
        const version = row.generation + 1;
        db.run(
          'INSERT INTO editions VALUES(?,?,?,?,?,?,?)',
          id,
          version,
          row.text,
          row.digest,
          input.audience,
          verifiedBy,
          verifiedUntil,
        );
        db.run('UPDATE places SET active=?,generation=? WHERE id=?', version, version, id);
      } else {
        db.run('UPDATE places SET active=NULL,generation=generation+1 WHERE id=?', id);
      }
    }
    const result = ownerView(ownRow(db, owner, placeId), now);
    return receipt(db, owner, key, fingerprint, result, now);
  });
}
