import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { privacyFindings } from '../../scripts/audit-package.mjs';

describe('AimSpec release gate', () => {
  it('checks the source and generated distribution using the same rules', () => {
    const sample = Buffer.from('private repository' + ': synthetic-team');
    for (const name of ['src/sample.ts', 'dist/sample.js', 'docs/guide.md']) {
      expect(privacyFindings(name, sample)).toHaveLength(1);
      expect(privacyFindings(name, sample).join()).not.toContain('synthetic-team');
    }
  });

  it('requires successful checks before tagging or publishing', () => {
    const code = readFileSync('scripts/publish-release.mjs', 'utf8');
    expect(code.indexOf('await gate(')).toBeGreaterThan(0);
    expect(code.indexOf('await gate(')).toBeLessThan(code.indexOf("git('tag',"));
    expect(code.indexOf("git('tag',")).toBeLessThan(code.indexOf("gh('release', 'create'"));
    for (const file of ['ci', 'aimspec']) {
      const workflow = readFileSync(`.github/workflows/${file}.yml`, 'utf8');
      expect(workflow).toContain('node scripts/release-gate.mjs');
    }
  });
});
