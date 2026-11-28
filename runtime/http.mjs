import { Problem, listPublic, myPlaces, mutate, resolve, setSuspended } from './registry.mjs';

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
  <style>*{box-sizing:border-box}body{margin:0;background:#f7f4ed;color:#251f28;font:1rem/1.55 system-ui,sans-serif}main{max-width:46rem;margin:auto;padding:2rem clamp(1rem,4vw,3rem) 4rem}nav,footer{display:flex;gap:1.4rem;flex-wrap:wrap}nav{padding-bottom:1.4rem;border-bottom:1px solid #9c9388}h1,h2{font-family:system-ui,sans-serif;line-height:1.1}h1{font-size:clamp(2.6rem,8vw,4.6rem);margin:.65em 0 .35em}a{color:#342f83;text-underline-offset:.18em}article,section{background:#fffdf8;padding:1.4rem;margin:1rem 0;border:1px solid #c9c1b6;border-radius:.55rem}article h2{margin:.2em 0}a.button,button{display:inline-block;background:#322d64;color:white;padding:.72rem 1.1rem;border:0;border-radius:.35rem;font:inherit;text-decoration:none;cursor:pointer}footer{margin-top:2rem}form{margin:.8em 0}input,textarea,select{display:block;width:100%;padding:.65rem;margin:.4rem 0}.search{display:flex;align-items:center;gap:.5rem}.search input{min-width:0;flex:1}code,dd,.origin,a{overflow-wrap:anywhere}dd{margin:0 0 .6rem}dt{font-weight:650}a:focus-visible,button:focus-visible{outline:3px solid #c24e05;outline-offset:3px}</style>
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
  const source = p.authority === 'operator-listed' ? 'Selected by MXT8' : 'Destination domain verified';
  return page(
    p.title,
    `<p>${escape(p.description)}</p><section><dl><dt>Destination</dt><dd>${escape(p.origin)}</dd><dt>Listing</dt><dd>${source}</dd><dt>Visit cost</dt><dd>0 Portal Power</dd></dl><a class="button" href="${p.enter}" target="_blank" rel="noopener noreferrer">Open ${escape(p.title)}</a><p>The destination operator manages content, access and conduct in this world. It opens in a new tab. Close it to return.</p></section><footer><a href="${escape(roomsUrl)}">Back to MXT8 Rooms</a><a href="https://mxt8.app/help?topic=content&amp;place=${p.id}#contact-support" rel="noreferrer">Report this directory listing</a></footer>`,
  );
}
const hidden = (name, value) => `<input type="hidden" name="${name}" value="${escape(value)}">`;
function form(action, fields, label) {
  return `<form method="post" action="${action}">${hidden('key', crypto.randomUUID())}${fields}<button>${label}</button></form>`;
}
function manager(db, actor, id, authUrl) {
  if (!authUrl) {
    return page('Connect your place locally', '<p>Open a terminal in the protocol repository. Create a private draft with <code>npm run place -- create my-room/place.json</code>.</p><p><a href="https://github.com/XEO-Protocol/mxt8-rooms-protocol/blob/main/pilot/README.md" rel="noreferrer">Read the builder guide</a></p>');
  }
  if (!actor?.owner)
    return page(
      'Connect your place',
      `<p>Sign in to list a place on MXT8. You choose the host and manage the world, its visitors and its moderation.</p><a href="${escape(authUrl)}">Sign in to MXT8</a> · <a href="/signup?next=%2Fplaces%2Fmanage">Create an account</a>`,
      401,
    );
  const items = myPlaces(db, actor.owner);
  if (!id)
    return page(
      'Connect your place',
      `<p>You host and moderate your world. MXT8 publishes the directory entry you choose to share. <a href="https://github.com/XEO-Protocol/mxt8-rooms-protocol/blob/main/START-HERE.md" rel="noreferrer">Builder guide and example descriptor</a></p><ul>${items.map((x) => `<li><a href="/places/manage?id=${x.id}">${escape(x.descriptor.title)}</a></li>`).join('')}</ul>${form('/places/manage/create', '<label>Connection descriptor JSON<textarea required rows="9" name="descriptorText"></textarea></label>', 'Create private draft')}`,
    );
  const draft = items.find((x) => x.id === id);
  if (!draft) throw new Problem(404, 'place_unavailable');
  const version = hidden('generation', draft.generation),
    action = '/places/manage/' + id + '/';
  const ctl = (op, fields, label) => form(action + op, version + fields, label);
  const state = draft.publishedVersion
    ? `<a href="/places/${id}">View published place</a>`
    : 'Private draft';
  return page(
    draft.descriptor.title,
    `<p>${state}</p><section><h2>Destination</h2>${ctl('edit', `<label>Descriptor JSON<textarea required rows="8" name="descriptorText">${escape(draft.descriptorText)}</textarea></label>`, 'Save new draft')}</section>
    <section><h2>Verify domain control</h2><p>Publish this TXT record in your DNS.</p><dl><dt>Name</dt><dd><code>${escape(draft.dns.name)}</code></dd><dt>Value</dt><dd><code>${escape(draft.dns.value)}</code></dd></dl>${ctl('verify', '', 'Check DNS record')}</section>
    <section><h2>Publication</h2><p>Destination <strong>${escape(draft.descriptor.launch.url)}</strong></p>${ctl('publish', hidden('digest', draft.digest) + '<label>Who can discover this place?<select name="audience"><option value="link">Anyone with the link</option><option value="public">Public directory</option></select></label>', 'Publish this revision')}${draft.publishedVersion ? ctl('withdraw', '', 'Withdraw published place') : ''}</section><a href="/places/manage">Your places</a>`,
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
      if (!api && id === 'manage' && parts.length === 1)
        return manager(db, actor, url.searchParams.get('id'), authUrl);
      if (api && id === 'mine' && parts.length === 1) {
        if (!actor?.owner) throw new Problem(401, 'sign_in_required');
        return json({ places: myPlaces(db, actor.owner) });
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
      clock,
    });
    return api ? json(result, op === 'create' ? 201 : 200) : redirect('/places/manage?id=' + result.id);
  } catch (err) {
    if (!(err instanceof Problem)) throw err;
    if (api) return json({ error: err.message }, err.status);
    const path = idPattern.test(parts[0]) ? '/places/' + parts[0] : '/places';
    const guidance =
      err.message === 'place_changed'
        ? 'This doorway has changed. Review the latest destination before opening it.'
        : err.message === 'dns_proof_missing'
          ? 'The expected TXT record was not found. Check the name and value, then try again.'
          : err.message === 'origin_proof_required'
            ? 'Verify the destination domain before publishing.'
            : 'Return to MXT8 to review the place or your draft.';
    return page(
      'Doorway unavailable',
      `<p>${guidance}</p><p><code>${escape(err.message)}</code></p><a href="${path}">Return to MXT8</a>`,
      err.status,
    );
  }
}
