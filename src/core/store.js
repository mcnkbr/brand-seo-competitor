import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { writeAtomic } from '../lib/fs.js';
import { withLock } from '../lib/lock.js';

/** Everything the tool persists lives in one folder (.competitor/): cache, discovery lists, results, lock. */
export function createStore(dir) {
  const path = (...p) => join(dir, ...p);
  const readJson = async (file) => {
    try { return JSON.parse(await readFile(path(file), 'utf8')); } catch (e) {
      if (e.code === 'ENOENT') return null;
      throw e;
    }
  };
  const writeJson = async (file, data) => {
    await mkdir(dir, { recursive: true });
    await writeAtomic(path(file), JSON.stringify(data, null, 2));
  };
  return {
    dir,
    readJson,
    writeJson,
    discoveryFile: (domain) => `discovery-${domain}.json`,
    resultsFile: (domain) => `results-${domain}.json`,
    async withLock(fn) {
      await mkdir(dir, { recursive: true });
      return withLock(path('lock'), fn);
    },
  };
}
