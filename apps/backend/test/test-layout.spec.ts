import { readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

// Specs live under test/, mirroring src/ (src/foo/bar.service.ts → test/foo/bar.service.spec.ts).
// vitest only runs test/**, so a spec left in src/ would silently never run; this fails instead.
describe('test layout', () => {
  it('has no spec files under src/', () => {
    const srcDir = join(__dirname, '..', 'src');
    const stray = readdirSync(srcDir, { recursive: true, encoding: 'utf8' })
      .filter((file) => /\.(spec|test)\.tsx?$/.test(file))
      .map((file) => relative(process.cwd(), join(srcDir, file)));
    expect(stray, 'move these to the same path under test/').toEqual([]);
  });
});
