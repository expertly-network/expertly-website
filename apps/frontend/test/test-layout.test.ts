import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Tests live under test/, mirroring the app (lib/dates.ts → test/lib/dates.test.ts).
// vitest only runs test/**, so a test left next to the code would silently never run; this
// fails instead.
const APP_ROOT = join(__dirname, '..');
const SKIP = new Set(['node_modules', '.next', 'test', 'public']);

describe('test layout', () => {
  it('has no test files outside test/', () => {
    const stray: string[] = [];
    for (const entry of readdirSync(APP_ROOT, { withFileTypes: true })) {
      if (SKIP.has(entry.name)) continue;
      const names = entry.isDirectory()
        ? readdirSync(join(APP_ROOT, entry.name), { recursive: true, encoding: 'utf8' }).map(
            (file) => join(entry.name, file),
          )
        : [entry.name];
      stray.push(...names.filter((file) => /\.(spec|test)\.tsx?$/.test(file)));
    }
    expect(stray, 'move these to the same path under test/').toEqual([]);
  });
});
