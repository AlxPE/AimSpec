import { describe, it, expect } from 'vitest';
import { auditEntries, assertPackHooks } from '../../scripts/audit-package.mjs';

const required = ['LICENSE', 'NOTICE', 'UPSTREAM.md', 'bin/aimspec.js', 'dist/aimspec/cli.js', 'extensions/team-workflow/LICENSE', 'extensions/team-workflow/NOTICE'];
const check = (extra: Record<string, string> = {}) => {
  const files = Object.fromEntries(required.map(name => [name, 'safe text']));
  Object.assign(files, extra);
  return auditEntries(Object.keys(files).map(path => ({ path })), name => Buffer.from(files[name]));
};

describe('release package privacy boundary', () => {
  it('rejects unreviewed hooks and retains the reviewed source-install build hook', () => {
    for (const hook of ['prepack', 'prepare', 'postpack']) {
      expect(() => assertPackHooks({ scripts: { [hook]: 'unexpected command' } })).toThrow(hook);
    }
    expect(() => assertPackHooks({ scripts: { build: 'explicit build', prepare: 'node build.js' } })).not.toThrow();
  });
  it('rejects maintainer files, private configuration and upstream launchers', () => {
    for (const name of ['AGENTS.md', 'CHANGELOG.md', '.env', '.agents/skills/private/SKILL.md', 'bin/openspec.js', 'dist/a.js.map']) {
      expect(check({ [name]: 'synthetic' }).some(f => f.includes('unexpected package file'))).toBe(true);
    }
  });
  it('reports private content without exposing the matched value', () => {
    const synthetic = ['customer' + ': fictional-tenant', 'https://service.example.' + 'internal', 'C:' + '\\Users' + '\\fictional\\private','ghp_' + 'z'.repeat(36), '/Users/' + 'sample-owner/private', 'someone' + '@sample-company.example.org'];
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
