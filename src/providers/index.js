import { ai } from './ai.js';
import { anthropic } from './anthropic.js';
import { dataforseo } from './dataforseo.js';

// Keyword data providers, in the order "auto" prefers them. anthropic is not one of them: it's the
// LLM client used by the ai provider and by the competitor filter.
export const PROVIDERS = { dataforseo, ai };
export const PROVIDER_NAMES = Object.keys(PROVIDERS);
export { anthropic };

export const PROVIDER_ENV = {
  dataforseo: 'DATAFORSEO_LOGIN and DATAFORSEO_PASSWORD',
  ai: 'ANTHROPIC_API_KEY',
};

/** auto = DataForSEO when its credentials are set, otherwise the Haiku fallback. */
export function selectProvider(choice, env) {
  const names = choice === 'auto' ? PROVIDER_NAMES : [choice];
  const found = names.map((n) => PROVIDERS[n]).find((p) => p.isConfigured(env));
  if (!found) {
    const need = choice === 'auto' ? `${PROVIDER_ENV.dataforseo}, or ${PROVIDER_ENV.ai} for the fallback` : PROVIDER_ENV[choice];
    throw new Error(`No credentials found: set ${need} (see .env.example)`);
  }
  return found;
}
