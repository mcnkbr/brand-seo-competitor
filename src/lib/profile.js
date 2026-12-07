const decodeEntities = (s) => s
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
  .replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;/g, ' ')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));

function clean(s, max = 500) {
  if (!s) return undefined;
  const v = decodeEntities(s.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
  return v ? v.slice(0, max) : undefined;
}

function getAttr(tag, attr) {
  const m = tag.match(new RegExp(`\\b${attr}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  return m ? m[2] ?? m[3] ?? m[4] : undefined;
}

function metaContent(html, key) {
  for (const tag of html.match(/<meta\b[^>]*>/gi) || []) {
    const k = getAttr(tag, 'name') || getAttr(tag, 'property');
    if (k && k.toLowerCase() === key) return clean(getAttr(tag, 'content'));
  }
  return undefined;
}

function linkHref(html, relMatch) {
  for (const tag of html.match(/<link\b[^>]*>/gi) || []) {
    const rel = getAttr(tag, 'rel');
    if (rel && relMatch.test(rel)) return getAttr(tag, 'href');
  }
  return undefined;
}

function headings(html, tag, limit) {
  const out = [];
  const re = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, 'gi');
  let m;
  while ((m = re.exec(html)) && out.length < limit) {
    const t = clean(m[1], 200);
    if (t) out.push(t);
  }
  return out;
}

function structuredTypes(html) {
  const types = new Set();
  const walk = (node) => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (node && typeof node === 'object') {
      const t = node['@type'];
      if (typeof t === 'string') types.add(t);
      else if (Array.isArray(t)) t.forEach((x) => typeof x === 'string' && types.add(x));
      Object.values(node).forEach(walk);
    }
  };
  const re = /<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html))) {
    try { walk(JSON.parse(m[1])); } catch { /* invalid JSON-LD is ignored */ }
  }
  return [...types].slice(0, 10);
}

/** Pulls the parts of a home page that describe what the site is about. Pure, regex based. */
export function parseProfile(html, baseUrl) {
  const abs = (u) => {
    if (!u) return undefined;
    try { return new URL(u, baseUrl).toString(); } catch { return undefined; }
  };
  const lang = getAttr(html.match(/<html\b[^>]*>/i)?.[0] || '', 'lang');
  const keywords = metaContent(html, 'keywords')?.split(',').map((k) => k.trim()).filter(Boolean).slice(0, 20);
  const body = html
    .replace(/<(script|style|noscript|svg|nav|footer|header)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ');

  return {
    url: baseUrl,
    title: clean(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1], 300),
    metaDescription: metaContent(html, 'description'),
    lang: lang?.trim() || undefined,
    canonical: abs(linkHref(html, /\bcanonical\b/i)),
    keywords: keywords?.length ? keywords : undefined,
    og: {
      title: metaContent(html, 'og:title'),
      description: metaContent(html, 'og:description'),
      siteName: metaContent(html, 'og:site_name'),
    },
    h1: headings(html, 'h1', 5),
    h2: headings(html, 'h2', 10),
    structuredDataTypes: structuredTypes(html),
    contentSample: clean(body, 20000)?.split(' ').slice(0, 500).join(' '),
  };
}
