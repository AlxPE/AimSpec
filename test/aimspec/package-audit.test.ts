import { describe, it, expect } from 'vitest';
import { auditEntries, assertNoPackHooks } from '../../scripts/audit-package.mjs';

const required = ['LICENSE', 'NOTICE', 'UPSTREAM.md', 'bin/aimspec.js', 'dist/aimspec/cli.js', 'extensions/team-workflow/LICENSE', 'extensions/team-workflow/NOTICE'];
const check = (extra: Record<string, string> = {}) => {
  const files = Object.fromEntries(required.map(name => [name, 'safe text']));
  Object.assign(files, extra);
  return auditEntries(Object.keys(files).map(path => ({ path })), name => Buffer.from(files[name]));
};

describe('release package privacy boundary', () => {
  it('rejects pack lifecycle hooks before npm can execute them', () => {
    for (const hook of ['prepack', 'prepare', 'postpack']) {
      expect(() => assertNoPackHooks({ scripts: { [hook]: 'unexpected command' } })).toThrow(hook);
    }
    expect(() => assertNoPackHooks({ scripts: { build: 'explicit build' } })).not.toThrow();
  });
  it('rejects maintainer files, private configuration and upstream launchers', () => {
    for (const name of ['AGENTS.md', 'CHANGELOG.md', '.env', '.agents/skills/private/SKILL.md', 'bin/openspec.js', 'dist/a.js.map']) {
      expect(check({ [name]: 'synthetic' }).some(f => f.includes('unexpected package file'))).toBe(true);
    }
  });
  it('reports private content without exposing the matched value', () => {
    const synthetic = ['ghp_' + 'z'.repeat(36), '/Users/sample-owner/private', 'someone@sample-company.example.org'];
    for (const value of synthetic) {
      const findings = check({ 'README.md': value });
      expect(findings.length).toBeGreaterThan(0);
      expect(findings.join('\n')).not.toContain(value);
    }
  });
  it('accepts public transport/example identities and requires notices', () => {
    expect(check({ 'README.md': 'git@github.com you@example.com /Users/you/project' })).toEqual([]);
    expect(auditEntries([], () => Buffer.from(''))).toContain('LICENSE: required release file is missing');
  });
});
