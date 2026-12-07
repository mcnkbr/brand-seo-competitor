import { COUNTRY_LOCATION_CODES, DEFAULT_LANGUAGE } from '../constants.js';
import { defaultCountry } from './domains.js';

/**
 * Language: --language, else the site's <html lang>, else English. Country: --country, else the
 * usual country for that language. Throws on a country we have no Google location code for.
 */
export function resolveLocale({ language, country } = {}, profile = null) {
  const lang = (language || profile?.lang || DEFAULT_LANGUAGE).toLowerCase().slice(0, 2);
  const cc = (country || defaultCountry(lang)).toUpperCase();
  const locationCode = COUNTRY_LOCATION_CODES[cc];
  if (!locationCode) throw new Error(`Unsupported country: ${cc} (supported: ${Object.keys(COUNTRY_LOCATION_CODES).join(', ')})`);
  return { country: cc, languageCode: lang, locationCode };
}
