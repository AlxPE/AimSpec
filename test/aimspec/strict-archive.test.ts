import { afterEach, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const cli = path.resolve('bin/aimspec.js');
const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) fs.rmSync(root, { recursive: true, force: true });
});
const original = '### Requirement: List orders\nThe system SHALL show only paid orders.\n\n#### Scenario: Visibility\n- **WHEN** asked\n- **THEN** show paid orders\n';
const renamed = original.replace('List orders', 'Show orders');
const header = '# Orders\n\n## Purpose\nDescribe paid orders visible to a customer in the account.\n\n## Requirements\n\n';
const delta = '## RENAMED Requirements\n- FROM: `### Requirement: List orders`\n- TO: `### Requirement: Show orders`\n';
const review = {
  outcome: 'no-impact', rationale: 'The paid-only rule in FR-1 stays the same.',
  sections: ['FR-1'], inputs: [], consistency: 'passed',
  clarification: { status: 'not-needed', summary: 'The approved terminology is unambiguous.' },
  verification: { check: 'Inspect paid orders fixture', result: 'passed', evidence: 'Only paid orders were shown' },
};
const archive = ['archive', 'orders', '--yes', '--json'];
function fixture(separate = false) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aimspec-strict-'));
  roots.push(root);
  const store = separate ? path.join(root, 'plan') : root;
  const opts = separate ? ['--store', 'studio'] : [];
  const run = (args: string[], success = true, flags = opts) => {
    const r = spawnSync(process.execPath, [cli, ...args, ...flags], {
      cwd: root, encoding: 'utf8', timeout: 30000,
      env: { ...process.env, NO_COLOR: '1', XDG_CONFIG_HOME: path.join(root, '.config'), XDG_DATA_HOME: path.join(root, '.data') },
    });
    if (success) expect(r.status, r.stderr || r.stdout).toBe(0);
    else expect(r.status, r.stderr || r.stdout).toBe(1);
    return r.stdout || r.stderr;
  };
  if (separate) {
    const hints = run(['store', 'setup', 'studio', '--path', store, '--no-init-git'], true, []);
    expect(hints).toContain('aimspec setup --store studio');
    expect(hints).toContain('aimspec new change');
    run(['setup']);
  } else run(['init', '--tools', 'codex', '--scope', 'project']);
  const config = path.join(store, 'openspec/aimspec.json');
  const prd = path.join(store, 'PRD.md');
  fs.writeFileSync(prd, 'FR-1. Only paid orders are visible.');
  run(['configure', '--prd', 'PRD.md']);
  run(['new', 'change', 'orders']);
  const dir = path.join(store, 'openspec/changes/orders');
  const main = path.join(store, 'openspec/specs/orders/spec.md');
  const tasks = path.join(dir, 'tasks.md');
  const assessment = path.join(dir, 'prd-review.json');
  const changeSpec = path.join(dir, 'specs/orders/spec.md');
  fs.mkdirSync(path.dirname(main), { recursive: true });
  fs.mkdirSync(path.dirname(changeSpec), { recursive: true });
  fs.writeFileSync(main, header + original);
  fs.writeFileSync(changeSpec, delta);
  fs.writeFileSync(path.join(dir, 'proposal.md'), '## Why\nClarify the label for paid orders.\n\n## What Changes\n- Rename the title only.\n\n## Impact\n- Affected specs: orders\n');
  fs.writeFileSync(tasks, '- [x] Verify the order filter.\n');
  const record = (flags = opts) => {
    fs.writeFileSync(assessment, JSON.stringify(review));
    return JSON.parse(run(['review', 'record', 'orders', '--json'], true, flags));
  };
  return { root, run, config, prd, dir, main, tasks, assessment, changeSpec, record };
}

describe('AimSpec strict archive', () => {
  it('blocks missing tasks, open tasks, absent or stale review and changed inputs before writes', () => {
    const f = fixture();
    expect(JSON.parse(fs.readFileSync(f.config, 'utf8')).strictArchive).toBe(true);
    const blocked = (reason: RegExp) => {
      const result = JSON.parse(f.run([...archive, '--no-validate'], false));
      expect(result.status[0].code).toBe('archive_review_required');
      expect(result.status[0].message).toMatch(reason);
      expect(fs.readFileSync(f.main, 'utf8')).toBe(header + original);
      expect(fs.existsSync(f.dir)).toBe(true);
    };
    blocked(/Missing .*prd-review/);
    fs.unlinkSync(f.tasks);
    blocked(/completed tasks/);
    fs.writeFileSync(f.tasks, '- [ ] pending\n');
    f.record();
    blocked(/completed tasks/);
    fs.writeFileSync(f.tasks, '- [x] complete\n');
    blocked(/tasks.md/);
    f.record();
    fs.appendFileSync(f.prd, '\nReworded.');
    blocked(/PRD.md/);
    f.record();
    f.run(archive);
    expect(fs.readFileSync(f.main, 'utf8')).toContain(renamed.trim());
  });

  it('rejects manual body drift with both archive paths and accepts a faithful manual rename', () => {
    const f = fixture();
    expect(f.record().renameBodies).toHaveLength(1);
    for (const content of [renamed.replaceAll('paid', 'cancelled'), '### Requirement: Show orders\n']) {
      fs.writeFileSync(f.main, header + content);
      f.run(['sync', 'check', 'orders', '--json'], false);
      for (const flags of [[], ['--skip-specs', '--no-validate']]) {
        f.run([...archive, ...flags], false);
        expect(fs.readFileSync(f.main, 'utf8')).toBe(header + content);
        expect(fs.existsSync(f.dir)).toBe(true);
      }
    }
    fs.writeFileSync(f.main, header + renamed);
    f.run(['sync', 'check', 'orders', '--json']);
    f.run([...archive, '--skip-specs']);
  });

  it('preserves legacy and opt-out settings and fails closed on unverifiable renames', () => {
    const f = fixture();
    const binding = JSON.parse(fs.readFileSync(f.config, 'utf8'));
    for (const strictArchive of [false, undefined]) {
      const content = JSON.stringify({ ...binding, strictArchive, extra: 'keep' });
      fs.writeFileSync(f.config, content);
      f.run(['update', '--force']);
      expect(fs.readFileSync(f.config, 'utf8')).toBe(content);
    }
    fs.writeFileSync(f.main, header + renamed);
    expect(f.run([...archive, '--skip-specs'], false)).toContain('archive_specs_unsynchronized');
    fs.appendFileSync(f.changeSpec, '\n## MODIFIED Requirements\n\n' + renamed);
    f.run([...archive, '--skip-specs']);
  });

  it('honors an explicit blocked review in standard mode', () => {
    const f = fixture();
    const binding = JSON.parse(fs.readFileSync(f.config, 'utf8'));
    fs.writeFileSync(f.config, JSON.stringify({ ...binding, strictArchive: false }));
    fs.writeFileSync(f.assessment, JSON.stringify({ ...review, consistency: 'blocked' }));
    expect(f.run(archive, false)).toContain('archive_review_required');
    expect(fs.existsSync(f.dir)).toBe(true);
  });

  it('checks explicitly chosen live files at record, review and archive without copying source', () => {
    const f = fixture(true);
    const flags = ['--store', 'studio', '--project-input', 'source.js'];
    const file = path.join(f.root, 'source.js');
    fs.writeFileSync(file, 'original');
    expect(f.record(flags).projectInputs[0].path).toBe('source.js');
    f.run(['review', 'check', 'orders'], true, flags);
    expect(f.run(archive, false)).toContain('--project-input');
    fs.writeFileSync(file, 'changed');
    const failure = JSON.parse(f.run(archive, false, flags)).status[0];
    expect(failure.message).toContain('source.js');
    expect(failure.fix).toContain('aimspec review check orders --store studio --project-input source.js');
    f.run(['review', 'check', 'orders'], false, flags);
    f.run(['review', 'record', 'orders'], false, [...flags.slice(0, -1), '../outside']);
    fs.writeFileSync(file, 'original');
    f.run(archive, true, flags);
    expect(fs.existsSync(path.join(f.root, 'plan/source.js'))).toBe(false);
  });

  it('batches equivalent stage choices and retains high-risk review routing', () => {
    const f = fixture();
    const batch = JSON.parse(f.run(['specialists', '--stage', 'explore,propose,apply,verify', '--risk', 'high', '--json']));
    expect(batch.independentReviewRequired).toBe(true);
    expect(batch.roles).toHaveLength(3);
    for (const stage of batch.routing) {
      const single = JSON.parse(f.run(['specialists', '--stage', stage.stage, '--risk', 'high', '--json']));
      expect(stage.roles).toEqual(single.roles.map((role: {id:string}) => role.id));
    }
    f.run(['specialists', '--stage', 'apply,unknown'], false);
  });
});
