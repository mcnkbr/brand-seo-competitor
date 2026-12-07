import { createHash } from 'node:crypto';

/**
 * Paid provider calls are cached on disk. fn must return { items, cost }. A cache hit costs 0.
 * Failures are never cached. --fresh skips reading but still writes.
 */
export async function cached(ctx, parts, fn) {
  const { store, opts } = ctx;
  const file = `cache-${createHash('sha1').update(parts.join('|')).digest('hex').slice(0, 16)}.json`;
  const ttl = opts.cacheDays * 86_400_000;

  if (!opts.fresh && ttl > 0) {
    const hit = await store.readJson(file);
    if (hit && Date.now() - hit.at < ttl) return { items: hit.value.items, cost: 0, cached: true };
  }
  const value = await fn();
  if (ttl > 0) await store.writeJson(file, { at: Date.now(), value: { items: value.items, cost: value.cost } });
  return { ...value, cached: false };
}
