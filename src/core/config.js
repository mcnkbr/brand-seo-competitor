import { anthropic, PROVIDERS } from '../providers/index.js';

/**
 * Per-provider settings (model, prices, base URL). The defaults live in each provider's own
 * `defaults`; model and base URL can be overridden through env vars.
 */
export function buildConfig(env = process.env) {
  const build = ({ defaults }) => {
    const { modelEnv, model, baseUrlEnv, baseUrl, ...rest } = defaults;
    return { ...rest, ...(model ? { model: env[modelEnv] || model } : {}), baseUrl: (env[baseUrlEnv] || baseUrl).replace(/\/+$/, '') };
  };
  return { anthropic: build(anthropic), dataforseo: build(PROVIDERS.dataforseo) };
}
