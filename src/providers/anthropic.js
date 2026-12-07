const cost = ([pin, pout], inTok, outTok) => (inTok * pin + outTok * pout) / 1e6;

// Models sometimes wrap JSON in prose or code fences, so take the outermost {...}.
export function parseJsonReply(text) {
  const s = String(text ?? '');
  const a = s.indexOf('{');
  const b = s.lastIndexOf('}');
  if (a < 0 || b <= a) throw new Error('the model did not return JSON');
  return JSON.parse(s.slice(a, b + 1));
}

export const anthropic = {
  name: 'anthropic',
  keyEnv: 'ANTHROPIC_API_KEY',
  defaults: {
    modelEnv: 'ANTHROPIC_MODEL', model: 'claude-haiku-5-5',
    baseUrlEnv: 'ANTHROPIC_BASE_URL', baseUrl: 'https://api.anthropic.com',
    price: [1.0, 5.0], // $ per 1M tokens, rough and unchecked
  },
  isConfigured: (env) => Boolean(env.ANTHROPIC_API_KEY),
  headers: (env) => ({ 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' }),

  /** One JSON-only question to the model. Returns { data, cost, inTok, outTok }. */
  async askJson({ system, user, maxTokens = 1500, temperature = 0.3 }, { cfg, env, http }) {
    const c = cfg.anthropic;
    const d = await http.post(`${c.baseUrl}/v1/messages`, anthropic.headers(env), {
      model: c.model, max_tokens: maxTokens, temperature, system,
      messages: [{ role: 'user', content: user }],
    });
    const text = (d.content ?? []).filter((x) => x.type === 'text').map((x) => x.text).join('');
    const inTok = d.usage?.input_tokens ?? 0;
    const outTok = d.usage?.output_tokens ?? 0;
    return { data: parseJsonReply(text), inTok, outTok, cost: cost(c.price, inTok, outTok) };
  },
};
