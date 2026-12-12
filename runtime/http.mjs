import { Problem, listPublic, myPlaces, mutate, resolve, setSuspended } from './registry.mjs';

import shop from '../examples/virtual-shop.json' with { type: 'json' };
import game from '../examples/game-world.json' with { type: 'json' };
import profile from '../examples/personal-room.json' with { type: 'json' };

const headers = {
  'cache-control': 'private, no-store',
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'content-security-policy':
    "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
};
const idPattern = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const escape = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { ...headers, 'content-type': 'application/json; charset=utf-8' },
  });
const redirect = (location) => new Response(null, { status: 303, headers: { ...headers, location } });
function page(title, body, status = 200) {
  return new Response(
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escape(title)} · MXT8 Rooms</title>
  <style>*{box-sizing:border-box}body{margin:0;background:#f7f4ed;color:#251f28;font:1rem/1.55 system-ui,sans-serif}main{max-width:46rem;margin:auto;padding:2rem clamp(1rem,4vw,3rem) 4rem}nav,footer{display:flex;gap:1.4rem;flex-wrap:wrap}nav{padding-bottom:1.4rem;border-bottom:1px solid #9c9388}h1,h2{font-family:system-ui,sans-serif;line-height:1.1}h1{font-size:clamp(2.6rem,8vw,4.6rem);margin:.65em 0 .35em}a{color:#342f83;text-underline-offset:.18em}article,section{background:#fffdf8;padding:1.4rem;margin:1rem 0;border:1px solid #c9c1b6;border-radius:.55rem}article h2{margin:.2em 0}a.button,button{display:inline-block;background:#322d64;color:white;padding:.72rem 1.1rem;border:0;border-radius:.35rem;font:inherit;text-decoration:none;cursor:pointer}footer{margin-top:2rem}form{margin:.8em 0}input,textarea,select{display:block;width:100%;padding:.65rem;margin:.4rem 0}.search{display:flex;align-items:center;gap:.5rem}.search input{min-width:0;flex:1}main{overflow-wrap:anywhere}section h2:first-child{margin-top:0}textarea{font:0.95rem/1.4 monospace}select{font:inherit}nav{row-gap:.35rem}button.secondary{background:transparent;color:#342f83;border:1px solid}time{font-variant-numeric:tabular-nums}summary{cursor:pointer;color:#342f83}dd{margin:0 0 .6rem}dt{font-weight:650}a:focus-visible,button:focus-visible{outline:3px solid #c24e05;outline-offset:3px}</style>
  <main><nav aria-label="Rooms"><a href="/places">Connected places</a></nav><h1>${escape(title)}</h1>${body}</main></html>`,
    { status, headers: { ...headers, 'content-type': 'text/html; charset=utf-8' } },
  );
}

export async function boundedText(message, limit) {
  if (Number(message.headers.get('content-length') || 0) > limit)
    throw new Problem(413, 'body_too_large');
  const reader = message.body?.getReader();
  if (!reader) return '';
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0,
    text = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return text + decoder.decode();
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        throw new Problem(413, 'body_too_large');
      }
      text += decoder.decode(value, { stream: true });
    }
  } catch (err) {
    if (err instanceof TypeError) throw new Problem(400, 'invalid_encoding');
    throw err;
  } finally {
    reader.releaseLock();
  }
}

export async function checkDNS(name, value, fetcher = fetch) {
  const url = new URL('https://cloudflare-dns.com/dns-query');
  url.search = new URLSearchParams({ name, type: 'TXT' }).toString();
  try {
    const response = await fetcher(url, {
      headers: { accept: 'application/dns-json' },
      redirect: 'manual',
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw Error();
    const answer = JSON.parse(await boundedText(response, 32768));
    if (![0, 3].includes(answer.Status)) throw Error();
    return (
      answer.Status === 0 &&
      (answer.Answer || []).some(
        (rr) =>
          rr.type === 16 &&
          String(rr.name).toLowerCase().replace(/\.$/, '') === name &&
          rr.data === '"' + value + '"',
      )
    );
  } catch {
    throw new Problem(503, 'dns_temporarily_unavailable');
  }
}

// Only the registry constructs this request from the saved destination.
// A redirect, fallback HTML page or different file proves nothing.
export async function checkFile(file, fetcher = fetch) {
  try {
    const response = await fetcher(file.url, {
      headers: { accept: 'text/plain' },
      redirect: 'manual',
      signal: AbortSignal.timeout(5000),
    });
    const type = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
    if (response.status !== 200 || type !== 'text/plain' ||
        Number(response.headers.get('content-length')) > 512) {
      await response.body?.cancel();
      if (response.status >= 500 || response.status === 429) throw Error();
      return false;
    }
    const text = await boundedText(response, 512);
    return text.replace(/\r?\n$/, '') === file.value;
  } catch (err) {
    if (err instanceof Problem) return false;
    throw new Problem(503, 'file_temporarily_unavailable');
  }
}

function directory(result, roomsUrl, query) {
  const cards = result.places
    .map(
      (p) =>
        `<article><h2><a href="${p.href}">${escape(p.title)}</a></h2><p>${escape(p.description)}</p><span class="origin">${escape(p.origin)}</span></article>`,
    )
    .join('');
  const more = new URLSearchParams({after:result.next || ''});
  if (query) more.set('q',query);
  const next = result.next ? `<a href="/places?${escape(more)}">More places</a>` : '';
  return page(
    'Connected places',
    `<p>Find independently hosted spaces. Each operator runs their own world and sets its visitor rules.</p>
    <form action="/places" role="search"><label for="place-search">Search public places</label>
    <div class="search"><input id="place-search" name="q" type="search" maxlength="100" value="${escape(query)}"><button>Search</button></div></form>
    ${cards || '<p>No matching public places.</p>'}${next}<footer><a href="/places/manage">Connect your place</a><a href="${escape(roomsUrl)}">Back to MXT8 Rooms</a></footer>`,
  );
}
function detail(p, roomsUrl) {
  const source = {
    'operator-listed': 'Selected by MXT8',
    'file-verified': 'Website file verified',
    'dns-verified': 'Destination domain verified',
  }[p.authority] || 'External listing';
  return page(
    p.title,
    `<p>${escape(p.description)}</p><section><dl><dt>Destination</dt><dd>${escape(p.origin)}</dd><dt>Listing</dt><dd>${source}</dd><dt>Visit cost</dt><dd>0 Portal Power</dd></dl><a class="button" href="${p.enter}" target="_blank" rel="noopener noreferrer">Open ${escape(p.title)}</a><p>The destination operator manages content, access and conduct in this world. It opens in a new tab. Close it to return.</p></section><footer><a href="${escape(roomsUrl)}">Back to MXT8 Rooms</a><a href="https://mxt8.app/help?topic=content&amp;place=${p.id}#contact-support" rel="noreferrer">Report this directory listing</a></footer>`,
  );
}
const hidden = (name, value) => `<input type="hidden" name="${name}" value="${escape(value)}">`;
function form(action, fields, label) {
  const style = action.endsWith('/withdraw') ? ' class="secondary"' : '';
  return `<form method="post" action="${action}">${hidden('key', crypto.randomUUID())}${fields}<button${style}>${label}</button></form>`;
}
const builderGuide = '<a href="https://github.com/XEO-Protocol/mxt8-rooms-protocol/blob/main/START-HERE.md" rel="noreferrer">Builder guide</a>';
const labels = { draft: 'Private draft', published: 'Published', expired: 'Listing expired', suspended: 'Listing suspended' };
function when(ms) {
  const iso = new Date(ms).toISOString();
  return `<time datetime="${iso}">${iso.slice(0, 10)} at ${iso.slice(11, 16)} UTC</time>`;
}
function listing(draft, ctl) {
  const live = draft.publication;
  if (draft.status === 'suspended')
    return '<p>This listing is hidden. Contact MXT8 about the suspension.</p>' +
      (live ? ctl('withdraw', '', 'Withdraw published place') : '');
  if (!live) return draft.verifiedBy
    ? '<p>Only you can see this draft. Choose who can discover it when you publish.</p>'
    : '<p>Only you can see this draft. Verify the destination to publish it.</p>';
  const audience = live.audience === 'public' ? 'Public directory' : 'Anyone with the link';
  const expired = draft.status === 'expired';
  return `<dl><dt>${expired ? 'Previous audience' : 'Audience'}</dt><dd>${audience}</dd>
    <dt>${expired ? 'Previous destination' : 'Live destination'}</dt><dd>${escape(live.url)}</dd>
    <dt>${expired ? 'Expired' : 'Expires'}</dt><dd>${when(live.expiresAt)}</dd></dl>
    ${expired ? '<p>The listing is offline. Verify and publish again to restore the same place link.</p>'
      : `<a href="/places/${draft.id}">View published place</a>${ctl('withdraw', '', 'Withdraw published place')}`}
    ${live.digest !== draft.digest ? '<p>Your private draft has unpublished changes. Review the destination before publishing.</p>' : ''}`;
}

function verification(draft, ctl, now) {
  const { file, dns, verifiedBy, verifiedUntil, challengeUntil } = draft;
  if (verifiedBy) {
    const method = verifiedBy === 'file-verified' ? 'Website file' : 'DNS record';
    const renew = draft.status === 'published' && draft.publication.expiresAt === verifiedUntil
      ? `<p>To renew, get a new code, verify it and publish again. Your listing stays live until its current expiry.</p>${ctl('renew', '', 'Start renewal')}` : '';
    return `<h2>${method} verified</h2><p>This draft is verified until ${when(verifiedUntil)}. You can remove the verification ${verifiedBy === 'file-verified' ? 'file' : 'record'}.</p>${renew}`;
  }
  if (challengeUntil <= now)
    return `<h2>Verification code expired</h2><p>Get a fresh code for this draft. Each code lasts 24 hours.</p>
      ${ctl('renew', '', draft.publication ? 'Start renewal' : 'Get a new verification code')}`;
  const upload = file ? `<h3>Website file</h3>
    <p><a href="/places/manage?id=${draft.id}&amp;download=${draft.generation}">Download verification file</a></p>
    <p>Upload this file next to your page without changing its name. Check that it opens as plain text at the following address.</p>
    <p><code>${escape(file.url)}</code></p>
    <details><summary>Create the file yourself</summary>
    <p>Save a plain text file named <code>${escape(file.filename)}</code> containing only the following line.</p>
    <p><code>${escape(file.value)}</code></p></details>
    ${ctl('verify-file', '', 'Check verification file')}<h3>Or use DNS</h3>` : '';
  return `<h2>Verify your destination</h2>
    <p>Use ${file ? 'one of the methods below' : 'the DNS record below'} by ${when(challengeUntil)}. Verification lasts 30 days. Publish separately when you’re ready.</p>
    ${upload}<p>Add a TXT record with your DNS provider.</p>
    <dl><dt>Name</dt><dd><code>${escape(dns.name)}</code></dd><dt>Value</dt><dd><code>${escape(dns.value)}</code></dd></dl>
    ${ctl('verify', '', 'Check DNS record')}
    <p>No access to ${file ? 'the files or DNS' : 'DNS'}? You can still share a direct door without a listing. ${builderGuide}</p>`;
}

function manager(db, actor, params, authUrl, now) {
  if (!authUrl) {
    return page('Connect your place locally', '<p>Open a terminal in the protocol repository. Create a private draft with <code>npm run place -- create my-room/place.json</code>.</p><p><a href="https://github.com/XEO-Protocol/mxt8-rooms-protocol/blob/main/pilot/README.md" rel="noreferrer">Read the builder guide</a></p>');
  }
  if (!actor?.owner)
    return page(
      'Connect your place',
      `<p>You host your world and set its visitor rules. Share a direct door freely or sign in to add an optional MXT8 listing.</p>
      <p><a class="button" href="${escape(authUrl)}">Sign in to MXT8</a> · <a href="/signup?next=%2Fplaces%2Fmanage">Create an account</a></p>
      <p>For a listing you’ll need a verified account and either a DNS record or a website file on a supported host. ${builderGuide}</p>`,
      401,
    );
  const items = myPlaces(db, actor.owner, now);
  const id = params.get('id');
  if (!id) {
    const starters = { shop, game, profile };
    const key = params.get('template');
    const example = Object.hasOwn(starters, key) ? JSON.stringify(starters[key], null, 2) : '';
    const list = items.map(x => `<li><a href="/places/manage?id=${x.id}">${escape(x.descriptor.title)}</a> · ${labels[x.status]}${x.status === 'published' ? ' until ' + when(x.publication.expiresAt) : ''}</li>`).join('');
    return page(
      'Connect your place',
      `<p>You host and moderate your world. MXT8 publishes the directory entry you choose to share. ${builderGuide}</p>
      ${list ? '<h2>Your places</h2><ul>' + list + '</ul>' : ''}
      <section><h2>New place</h2>
      <p>Paste your descriptor or start with a template. Replace the sample address and details before saving.</p>
      <nav aria-label="Templates"><a href="?template=shop">Virtual shop</a><a href="?template=game">Game world</a><a href="?template=profile">Personal space</a></nav>
      ${form('/places/manage/create', `<label>Connection descriptor JSON<textarea required rows="12" name="descriptorText" spellcheck="false">${escape(example)}</textarea></label>`, 'Create private draft')}</section>`,
    );
  }
  const draft = items.find(x => x.id === id);
  if (!draft) throw new Problem(404, 'place_unavailable');
  if (params.has('download')) {
    if (!draft.file || draft.status === 'suspended') throw new Problem(404, 'file_check_unavailable');
    if (params.get('download') !== String(draft.generation)) throw new Problem(409, 'revision_conflict');
    if (draft.challengeUntil <= now) throw new Problem(410, 'challenge_expired');
    return new Response(draft.file.value + '\n', {
      headers: {
        ...headers,
        'content-type': 'text/plain; charset=utf-8',
        'content-disposition': `attachment; filename="${draft.file.filename}"`,
      },
    });
  }
  const version = hidden('generation', draft.generation);
  const ctl = (op, fields, label) => form('/places/manage/' + id + '/' + op, version + fields, label);
  const priorPublic = draft.publication?.audience === 'public';
  const current = draft.status === 'published' && draft.publication.digest === draft.digest &&
    draft.publication.expiresAt === draft.verifiedUntil;
  const publish = draft.verifiedBy && draft.status !== 'suspended'
    ? `<section><h2>${current ? 'Change audience' : 'Publish your draft'}</h2><p>Anyone who receives the link can open the listing. Your site controls who can enter your world.</p>
      ${ctl('publish', hidden('digest', draft.digest) + `<label>Who can discover this place?<select name="audience"><option value="link">Anyone with the link</option><option value="public"${priorPublic ? ' selected' : ''}>Public directory</option></select></label>`, current ? 'Update audience' : 'Publish this revision')}</section>`
    : '';
  return page(
    draft.descriptor.title,
    `<a href="/places/manage">Your places</a>
    <section><h2>${labels[draft.status]}</h2>${listing(draft, ctl)}</section>
    <section><h2>Draft destination</h2><p>${escape(draft.descriptor.launch.url)}</p>
    <details><summary>Edit descriptor</summary><p>Saving starts a fresh verification. Your current listing keeps its original destination and expiry.</p>
      ${ctl('edit', `<label>Descriptor JSON<textarea required rows="10" name="descriptorText" spellcheck="false">${escape(draft.descriptorText)}</textarea></label>`, 'Save new draft')}</details></section>
    ${draft.status === 'suspended' ? '' : `<section>${verification(draft, ctl, now)}</section>${publish}`}`,
  );
}

export async function handlePlaces(
  request,
  {
    db,
    actor = null,
    allowed = null,
    clock = Date.now,
    verifyDNS = checkDNS,
    verifyFile = checkFile,
    roomsUrl = '/rooms',
    authUrl = '/login?next=%2Fplaces%2Fmanage',
  },
) {
  const url = new URL(request.url),
    path = url.pathname;
  const parts = path.split('/').slice(1);
  const api = parts[0] === 'api';
  try {
    if (api) parts.shift();
    if (parts.shift() !== 'places') throw new Problem(404, 'unknown_route');
    const [id, action, extra] = parts;
    if (request.method === 'GET') {
      if (api && id === 'status' && parts.length === 1)
        return json({ enabled: true, mode: 'external-web' });
      if (!api && id === 'manage' && parts.length === 1) {
        // Browsers can send Origin: null on form POSTs from no-referrer pages.
        // Keep the origin for our own forms only. Visitor pages and redirects stay private.
        const response = manager(db, actor, url.searchParams, authUrl, clock());
        if (!response.headers.has('content-disposition')) response.headers.set('referrer-policy', 'same-origin');
        return response;
      }
      if (api && id === 'mine' && parts.length === 1) {
        if (!actor?.owner) throw new Problem(401, 'sign_in_required');
        return json({ places: myPlaces(db, actor.owner, clock()) });
      }
      if (!parts.length) {
        const after = url.searchParams.get('after') || '';
        if (after && !idPattern.test(after)) throw new Problem(400, 'invalid_cursor');
        const query = (url.searchParams.get('q') || '').trim();
        if (query.length > 100) throw new Problem(400,'query_too_long');
        const list = listPublic(db, clock(), after, allowed, query);
        return api ? json(list) : directory(list, roomsUrl, query);
      }
      if (!idPattern.test(id) || parts.length > 2) throw new Problem(404, 'place_unavailable');
      if (parts.length === 1) {
        const { place } = resolve(db, id, clock(), undefined, allowed);
        return api ? json(place) : detail(place, roomsUrl);
      }
      if (!api && action === 'enter') {
        if (url.searchParams.size !== 1 || !url.searchParams.has('v'))
          throw new Problem(400, 'revision_required');
        return redirect(resolve(db, id, clock(), url.searchParams.get('v'), allowed).target);
      }
      throw new Problem(404, 'unknown_route');
    }
    if (request.method !== 'POST') throw new Problem(405, 'method_not_allowed');
    if (request.headers.get('origin') !== url.origin) throw new Problem(403, 'same_origin_required');
    if (!actor?.owner) throw new Problem(401, 'sign_in_required');
    let placeId, op, key, input;
    const type = (request.headers.get('content-type') || '').split(';')[0].trim();
    if (api) {
      if (type !== 'application/json') throw new Problem(415, 'json_required');
      if (parts.length && (parts.length !== 2 || !idPattern.test(id)))
        throw new Problem(404, 'unknown_route');
      placeId = id;
      op = parts.length ? action : 'create';
      key = request.headers.get('idempotency-key');
      try {
        input = JSON.parse(await boundedText(request, 210000));
      } catch (err) {
        if (err instanceof Problem) throw err;
        throw new Problem(400, 'invalid_json');
      }
      if (op === 'suspend' || op === 'restore') {
        if (!actor.admin) throw new Problem(403, 'admin_required');
        if (
          input === null ||
          typeof input !== 'object' ||
          Array.isArray(input) ||
          Object.keys(input).length
        )
          throw new Problem(400, 'invalid_request');
        return json(
          await setSuspended(db, {
            id: placeId,
            suspended: op === 'suspend',
            owner: actor.owner,
            key,
            clock,
          }),
        );
      }
    } else {
      if (id !== 'manage' || type !== 'application/x-www-form-urlencoded')
        throw new Problem(404, 'unknown_route');
      if (parts.length === 2 && action === 'create') op = 'create';
      else if (parts.length === 3 && idPattern.test(action)) {
        placeId = action;
        op = extra;
      } else throw new Problem(404, 'unknown_route');
      input = Object.fromEntries(new URLSearchParams(await boundedText(request, 210000)));
      key = input.key;
      delete input.key;
      if ('generation' in input) input.generation = Number(input.generation);
    }
    if (placeId && op === 'create') throw new Problem(404, 'unknown_route');
    const result = await mutate(db, {
      owner: actor.owner,
      key,
      action: op,
      id: placeId,
      input,
      verifyDNS,
      verifyFile,
      clock,
    });
    return api ? json(result, op === 'create' ? 201 : 200) : redirect('/places/manage?id=' + result.id);
  } catch (err) {
    if (!(err instanceof Problem)) throw err;
    if (api) return json({ error: err.message }, err.status);
    const managing = parts[0] === 'manage';
    const path = managing ? '/places/manage' + (idPattern.test(parts[1]) ? '?id=' + parts[1] : '')
      : idPattern.test(parts[0]) ? '/places/' + parts[0] : '/places';
    const guidance = {
      place_changed: 'This doorway has changed. Review the latest destination before opening it.',
      dns_proof_missing: 'Check the TXT name and value. Your DNS provider may need some time to publish it.',
      file_proof_missing: 'Check the file name, address and code. The address must serve plain text directly without a redirect.',
      file_temporarily_unavailable: 'The website did not respond normally. Try the file check again shortly.',
      dns_temporarily_unavailable: 'The DNS service is temporarily unavailable. Try again shortly.',
      challenge_expired: 'Get a new verification code in your draft, then check it again.',
      origin_proof_required: 'Verify the destination before publishing.',
      invalid_descriptor: 'Check the JSON and HTTPS address in your descriptor. Use a starter template or run the direct door validator.',
      unsupported_connection: 'Choose external-web and remove required extensions for a direct door.',
      slug_in_use: 'You already have a place with this slug. Edit that place or choose a different slug.',
      slug_changed: 'Keep the existing slug when you edit a draft.',
      revision_conflict: 'Your draft has changed. Open the latest version and try again.',
    }[err.message] || 'Return to MXT8 to review the place or your draft.';
    return page(
      managing ? 'Check your draft' : 'Doorway unavailable',
      `<p>${guidance}</p><p><code>${escape(err.message)}</code></p><a href="${path}">${managing ? 'Return to your places' : 'Return to MXT8'}</a>`,
      err.status,
    );
  }
}
