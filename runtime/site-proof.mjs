// File checks target a known hosting provider's project domain. Only the
// registry chooses the filename, path and token. No destination code is loaded.
const projectHost = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.(github\.io|pages\.dev|netlify\.app|vercel\.app)$/;

export function siteProof(launchURL, id, challenge) {
  const url = new URL(launchURL);
  if (url.protocol !== 'https:' || url.port || url.username || url.password || !projectHost.test(url.hostname)) return null;
  if (!/^(?:\/[A-Za-z0-9_-][A-Za-z0-9._-]*)*\/(?:index\.html)?$/.test(url.pathname)) return null;
  const filename = 'mxt8-place-' + id + '.txt';
  return { filename, url: new URL(filename, url).href, value: challenge };
}
