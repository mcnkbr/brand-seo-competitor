import { analyzeStep, reportAnalysis } from './analyze.js';
import { discoverStep } from './discover.js';

// discover, then analyze the competitors it found (or --competitors when given)
export async function run(ctx) {
  const result = await ctx.store.withLock(async () => {
    const doc = ctx.opts.competitors.length ? null : await discoverStep(ctx);
    return analyzeStep(ctx, doc);
  });
  await reportAnalysis(ctx, result);
  return result;
}
