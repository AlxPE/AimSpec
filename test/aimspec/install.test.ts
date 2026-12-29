import { describe, expect, it, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { parse } from 'yaml';
import { installAimSpec } from '../../src/aimspec/install.js';

const roots: string[] = [];
const digest = (value: string) => crypto.createHash('sha256').update(value).digest('hex');
function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aimspec-install-'));
  roots.push(root);
  const write = (name: string, value: string) => {
    fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    fs.writeFileSync(path.join(root, name), value);
  };
  const read = (name: string) => fs.readFileSync(path.join(root, name), 'utf8');
  const snapshot = () => {
    const files: Record<string, string> = {};
    const visit = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) visit(full);
        else if (entry.isFile()) files[path.relative(root, full)] = fs.readFileSync(full, 'utf8');
        else files[path.relative(root, full)] = 'symlink';
      }
    };
    visit(root);
    return files;
  };
  return { root, write, read, snapshot };
}
afterEach(() => { for (const root of roots.splice(0)) fs.rmSync(root, { recursive: true, force: true }); });

const manifestPath = 'openspec/extensions/aimspec/manifest.json';
const policyPath = 'openspec/extensions/aimspec/prd/policy.md';

describe('AimSpec project extension installer', () => {
  it('installs generic defaults and assets without creating product requirements', () => {
    const f = fixture();
    const result = installAimSpec(f.root);
    const config = parse(f.read('openspec/config.yaml'));
    const binding = JSON.parse(f.read('openspec/aimspec.json'));
    expect(config.schema).toBe('spec-driven');
    expect(config.context).toContain('AIMSPEC:CONTEXT:START');
    expect(config.lifecycle.actions['aimspec-reconcile-prd']).toBeDefined();
    expect(config.lifecycle.actions['aimspec-specialists']).toBeDefined();
    expect(binding.strictArchive).toBe(true);
    expect(config.context).toContain('skip_specs: true');
    expect(config.context).toContain('specialists --stage explore,propose');
    expect(binding.prd.documents).toEqual([]);
    expect(binding.specialists.roles.product.skill).toBeNull();
    expect(result.changed).toContain(policyPath);
    expect(result.changed).toContain(manifestPath);
    expect(fs.existsSync(path.join(f.root, 'docs/PRD.md'))).toBe(false);
  });

  it('preserves existing project rules, comments, lifecycle behavior and bindings', () => {
    const f = fixture();
    f.write('openspec/config.yaml', '# Keep team comment\nschema: custom\ncontext: Existing team instruction.\nrules:\n  tasks: [Run acceptance checks]\nlifecycle:\n  actions:\n    team-check:\n      instructions: Keep this action.\n  triggers:\n    - on: change.apply.before\n      action: team-check\n      mode: suggest\n');
    f.write('requirements/product.md', '# Product');
    const binding = '{"version":1,"prd":{"documents":["requirements/product.md"],"policy":"openspec/extensions/aimspec/prd/policy.md"},"specialists":{"enabled":false,"roles":{}},"teamOption":"keep"}\n';
    f.write('openspec/aimspec.json', binding);
    const result = installAimSpec(f.root);
    const text = f.read('openspec/config.yaml');
    const config = parse(text);
    expect(config.schema).toBe('custom');
    expect(text).toContain('# Keep team comment');
    expect(config.context).toContain('Existing team instruction.');
    expect(config.rules.tasks).toEqual(['Run acceptance checks']);
    expect(config.lifecycle.actions['team-check'].instructions).toBe('Keep this action.');
    expect(config.lifecycle.triggers).toContainEqual({ on: 'change.apply.before', action: 'team-check', mode: 'suggest' });
    expect(f.read('openspec/aimspec.json')).toBe(binding);
    expect(result.preserved).toContain('openspec/aimspec.json');
  });

  it('supports config.yml without creating a competing config.yaml', () => {
    const f = fixture(); f.write('openspec/config.yml', 'schema: spec-driven\n');
    expect(installAimSpec(f.root).changed).toContain('openspec/config.yml');
    expect(fs.existsSync(path.join(f.root, 'openspec/config.yaml'))).toBe(false);
  });

  it('is byte-idempotent and adds no duplicate triggers or context references', () => {
    const f = fixture(); installAimSpec(f.root); const before = f.snapshot();
    const result = installAimSpec(f.root);
    expect(result.changed).toEqual([]);
    expect(f.snapshot()).toEqual(before);
    const config = parse(f.read('openspec/config.yaml'));
    expect(config.context.match(/AIMSPEC:CONTEXT:START/g)).toHaveLength(1);
    expect(new Set(config.lifecycle.triggers.map((v: unknown) => JSON.stringify(v))).size).toBe(config.lifecycle.triggers.length);
  });

  it('supports dry-run with no writes or directory creation', () => {
    const f = fixture();
    expect(installAimSpec(f.root, { dryRun: true }).changed).toContain('openspec/aimspec.json');
    expect(f.snapshot()).toEqual({});
  });

  it('updates a previously managed asset only when its recorded hash matches', () => {
    const f = fixture(); installAimSpec(f.root);
    const latest = f.read(policyPath);
    const manifest = JSON.parse(f.read(manifestPath));
    f.write(policyPath, 'An earlier installed policy.\n');
    manifest.files['prd/policy.md'] = digest('An earlier installed policy.\n');
    f.write(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
    expect(installAimSpec(f.root).changed).toContain(policyPath);
    expect(f.read(policyPath)).toBe(latest);
  });

  it('recovers an interrupted asset update when bytes already match the new bundle', () => {
    const f = fixture(); installAimSpec(f.root);
    const manifest = JSON.parse(f.read(manifestPath));
    manifest.files['prd/policy.md'] = digest('An earlier installed policy.\n');
    f.write(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
    expect(installAimSpec(f.root).changed).toContain(manifestPath);
    expect(installAimSpec(f.root).changed).toEqual([]);
  });

  it('updates an owned old trigger while preserving unrelated team triggers', () => {
    const f = fixture(); installAimSpec(f.root);
    const config = parse(f.read('openspec/config.yaml'));
    const manifest = JSON.parse(f.read(manifestPath));
    const trigger = config.lifecycle.triggers[0];
    const old = { ...trigger, mode: trigger.mode === 'auto' ? 'suggest' : 'auto' };
    config.lifecycle.triggers[0] = old;
    config.lifecycle.actions['team-check'] = { instructions: 'Retain the team check.' };
    const teamTrigger = { on: 'change.apply.before', action: 'team-check', mode: 'suggest' };
    config.lifecycle.triggers.push(teamTrigger);
    const stable = (value: unknown): string => JSON.stringify(value, (_key, child) => child && typeof child === 'object' && !Array.isArray(child) ? Object.fromEntries(Object.entries(child).sort(([a], [b]) => a.localeCompare(b))) : child);
    manifest.triggerHashes[0] = digest(stable(old));
    f.write('openspec/config.yaml', JSON.stringify(config));
    f.write(manifestPath, JSON.stringify(manifest));
    installAimSpec(f.root);
    const updated = parse(f.read('openspec/config.yaml'));
    expect(updated.lifecycle.triggers).toContainEqual(trigger);
    expect(updated.lifecycle.triggers).not.toContainEqual(old);
    expect(updated.lifecycle.triggers).toContainEqual(teamTrigger);
  });

  it('rejects divergent assets before changing any project files', () => {
    const f = fixture(); installAimSpec(f.root);
    f.write(policyPath, 'A deliberate local policy edit.\n');
    const before = f.snapshot();
    expect(() => installAimSpec(f.root)).toThrow(/conflicts with update/);
    expect(f.snapshot()).toEqual(before);
  });

  it('rejects a lifecycle action name conflict before installing assets', () => {
    const f = fixture();
    f.write('openspec/config.yaml', 'schema: spec-driven\nlifecycle:\n  actions:\n    aimspec-reconcile-prd:\n      instructions: Team-owned meaning.\n');
    const before = f.snapshot();
    expect(() => installAimSpec(f.root)).toThrow(/lifecycle action conflicts/);
    expect(f.snapshot()).toEqual(before);
  });

  it('rejects altered managed context and trigger conflicts without partial writes', () => {
    const f = fixture(); installAimSpec(f.root);
    const before = f.read('openspec/config.yaml');
    const edited = parse(before);
    edited.context = edited.context.replace('AIMSPEC:CONTEXT:START -->', 'AIMSPEC:CONTEXT:START -->\nLocally changed instruction.');
    f.write('openspec/config.yaml', JSON.stringify(edited));
    const changed = f.snapshot();
    expect(() => installAimSpec(f.root)).toThrow(/context conflicts/);
    expect(f.snapshot()).toEqual(changed);
    const config = parse(before);
    config.lifecycle.triggers.push({ on: 'change.apply.before', action: 'aimspec-reconcile-prd', mode: 'suggest' });
    f.write('openspec/config.yaml', JSON.stringify(config));
    const conflicting = f.snapshot();
    expect(() => installAimSpec(f.root)).toThrow(/trigger conflicts/);
    expect(f.snapshot()).toEqual(conflicting);
  });

  it('resumes after an interrupted config replacement without losing the original bytes', () => {
    const f = fixture();
    const config = 'openspec/config.yaml';
    const prior = 'schema: spec-driven\ncontext: Custom instructions.\n';
    f.write(config, prior);
    const target = path.join(fs.realpathSync(f.root), config);
    const rename = fs.renameSync;
    const spy = vi.spyOn(fs, 'renameSync').mockImplementation((from, to) => {
      if (to === target) throw Object.assign(new Error('Read-only target'), { code: 'EACCES' });
      rename(from, to);
    });
    try {
      expect(() => installAimSpec(f.root, { version: '0.2.1' })).toThrow('Read-only target');
    } finally {
      spy.mockRestore();
    }
    expect(f.read(config)).toBe(prior);
    expect(Object.keys(f.snapshot()).some(file => file.endsWith('.tmp'))).toBe(false);
    installAimSpec(f.root, { version: '0.2.1' });
    expect(parse(f.read(config)).context).toContain('Custom instructions.');
    expect(installAimSpec(f.root, { version: '0.2.1' }).changed).toEqual([]);
  });

  it('protects missing bindings, missing documents and unsupported downgrades', () => {
    const f = fixture();
    installAimSpec(f.root, { version: '0.2.1' });
    const binding = JSON.parse(f.read('openspec/aimspec.json'));
    binding.prd.documents = ['missing.md'];
    f.write('openspec/aimspec.json', JSON.stringify(binding));
    const before = f.snapshot();
    expect(() => installAimSpec(f.root)).toThrow(/missing.md/);
    expect(() => installAimSpec(f.root, { version: '0.2.0' })).toThrow(/Downgrade/);
    expect(f.snapshot()).toEqual(before);
    fs.unlinkSync(path.join(f.root, 'openspec/aimspec.json'));
    expect(() => installAimSpec(f.root)).toThrow(/Restore the original binding/);
  });

  it('rejects malformed project config and bindings before mutation', () => {
    const f = fixture(); f.write('openspec/aimspec.json', '{bad');
    const before = f.snapshot();
    expect(() => installAimSpec(f.root)).toThrow(/Invalid openspec\/aimspec.json/);
    expect(f.snapshot()).toEqual(before);
    fs.unlinkSync(path.join(f.root, 'openspec/aimspec.json'));
    f.write('openspec/config.yaml', 'lifecycle: []\n');
    const config = f.snapshot();
    expect(() => installAimSpec(f.root)).toThrow(/lifecycle must be an object/);
    expect(f.snapshot()).toEqual(config);
  });

  it('rejects a symlinked parent or target, including dangling symlinks', () => {
    for (const target of ['openspec', 'openspec/config.yaml', 'openspec/aimspec.json']) {
      const f = fixture(); const outside = fixture();
      const full = path.join(f.root, target); fs.mkdirSync(path.dirname(full), { recursive: true });
      fs.symlinkSync(path.join(outside.root, 'absent'), full);
      const before = f.snapshot();
      expect(() => installAimSpec(f.root)).toThrow(/Symlink/);
      expect(f.snapshot()).toEqual(before);
      expect(outside.snapshot()).toEqual({});
    }
  });

  it('rejects hard-linked writable targets and preserves outside contents', () => {
    const f = fixture(); const outside = fixture();
    outside.write('foreign.yaml', 'schema: spec-driven\n');
    fs.mkdirSync(path.join(f.root, 'openspec'));
    fs.linkSync(path.join(outside.root, 'foreign.yaml'), path.join(f.root, 'openspec/config.yaml'));
    const before = f.snapshot();
    expect(() => installAimSpec(f.root)).toThrow(/single-link/);
    expect(f.snapshot()).toEqual(before);
    expect(outside.read('foreign.yaml')).toBe('schema: spec-driven\n');
  });

  it('rejects manifest traversal before following any outside input', () => {
    const f = fixture(); installAimSpec(f.root);
    const manifest = JSON.parse(f.read(manifestPath));
    manifest.files['../../foreign.txt'] = digest('outside');
    f.write(manifestPath, JSON.stringify(manifest)); const before = f.snapshot();
    expect(() => installAimSpec(f.root)).toThrow(/Unsafe manifest asset path/);
    expect(f.snapshot()).toEqual(before);
  });
});
