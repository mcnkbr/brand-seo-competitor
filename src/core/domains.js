import { LANGUAGE_DEFAULT_COUNTRY, NOISE_DOMAINS } from '../constants.js';

export function normalizeDomain(input) {
  return String(input ?? '').toLowerCase().trim().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/[/?#].*$/, '');
}

const DOMAIN_RE = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9-]{2,}$/;
export const isValidDomain = (d) => DOMAIN_RE.test(d);

/** True for our own domain (and subdomains), social/marketplace noise, and gov/edu sites. */
export function isNoiseDomain(domain, ownDomain, extra = []) {
  const d = normalizeDomain(domain);
  const own = normalizeDomain(ownDomain);
  if (d === own || d.endsWith(`.${own}`)) return true;
  for (const n of [...NOISE_DOMAINS, ...extra.map(normalizeDomain)]) {
    if (d === n || d.endsWith(`.${n}`)) return true;
  }
  return /\.(gov|edu)(\.[a-z]{2})?$/.test(d);
}

export const defaultCountry = (language) => LANGUAGE_DEFAULT_COUNTRY[language] ?? 'US';
