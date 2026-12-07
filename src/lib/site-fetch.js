import dns from 'node:dns/promises';
import net from 'node:net';
import { parseProfile } from './profile.js';

const MAX_BYTES = 1024 * 1024;
const MAX_REDIRECTS = 3;

export function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  if (net.isIPv6(ip)) {
    const l = ip.toLowerCase();
    if (l === '::1' || l === '::') return true;
    if (l.startsWith('::ffff:')) return isPrivateIp(l.slice(7));
    return /^f[cd]/.test(l) || /^fe[89ab]/.test(l);
  }
  return true;
}

async function assertPublicHost(hostname, lookup) {
  if (net.isIP(hostname)) {
    if (isPrivateIp(hostname)) throw new Error('private IP addresses are not allowed');
    return;
  }
  const addrs = await lookup(hostname, { all: true });
  if (!addrs.length || addrs.some((a) => isPrivateIp(a.address))) throw new Error('host resolves to a private network');
}

async function readLimited(res) {
  const reader = res.body?.getReader();
  if (!reader) return '';
  const chunks = [];
  let total = 0;
  while (total < MAX_BYTES) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    total += value.length;
  }
  await reader.cancel().catch(() => undefined);
  return Buffer.concat(chunks).toString('utf8');
}

/**
 * Fetches a site's home page and returns a profile (title, description, headings...). Never throws:
 * on failure it returns { status: 'FAILED', error }. Redirects are followed by hand so every hop is
 * checked against private networks (SSRF).
 */
export async function fetchProfile(domain, { timeoutMs = 5000, fetchFn = globalThis.fetch, lookup = dns.lookup, now = () => new Date() } = {}) {
  const fetchedAt = now().toISOString();
  const signal = AbortSignal.timeout(timeoutMs);
  try {
    let current = `https://${domain}`;
    for (let i = 0; i <= MAX_REDIRECTS; i++) {
      const u = new URL(current);
      if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new Error('invalid protocol');
      await assertPublicHost(u.hostname, lookup);

      const res = await fetchFn(current, {
        redirect: 'manual',
        signal,
        headers: { 'User-Agent': 'brand-seo-competitor/0.1 (+https://github.com/mcnkbr/brand-seo-competitor)', Accept: 'text/html,application/xhtml+xml' },
      });
      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get('location');
        if (!loc) throw new Error('redirect without a location');
        current = new URL(loc, current).toString();
        continue;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      if (!(res.headers.get('content-type') || '').includes('html')) throw new Error('not an HTML page');
      return { status: 'OK', fetchedAt, ...parseProfile(await readLimited(res), current) };
    }
    throw new Error('too many redirects');
  } catch (e) {
    return { status: 'FAILED', fetchedAt, error: String(e?.message || e).slice(0, 200) };
  }
}
