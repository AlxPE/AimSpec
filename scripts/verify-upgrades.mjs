import {parse} from 'yaml';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';

const releases = {
  '0.1.0': 'a52d70c8ee3dc7de67606668f89d47be441ef8e4d6b8df37a85236853b01cba0',
  '0.1.1': '1116bc1495a7f39266023c2d65521761f889553f46ad8ffb8571547597e38c6a',
  '0.1.2': '1469410286aefab878a9585164ebc8275832a63a44ec5bee09990b15ecace402',
  '0.2.0': '932fc40e9305c112d49ce2be18f79a0a3cc6844fb8406203188d385183759787',
};
const hash = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');

function run(cwd, command, args, failure = false) {
  const state = path.join(cwd, '.isolated');
  const result = spawnSync(command, args, {
    cwd, encoding: 'utf8', timeout: 180000,
    env: { ...process.env, HOME: state, USERPROFILE: state, XDG_CONFIG_HOME: state,
      XDG_DATA_HOME: state, APPDATA: state, DO_NOT_TRACK: '1', NO_COLOR: '1',
      npm_config_cache: path.join(path.dirname(cwd), 'cache') },
  });
  if (result.error) throw result.error;
  if (failure) assert.equal(result.status, 1, args.join(' '));
  else assert.equal(result.status, 0, result.stderr || result.stdout);
  return result.stdout;
}

function install(dir, file) {
  fs.mkdirSync(dir);
  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  run(dir, npm, ['install', '--ignore-scripts', '--no-fund', '--no-audit', '--prefix', '.', file]);
  const cli = path.join(dir, 'node_modules/@alxpe/aimspec/bin/aimspec.js');
  return (project, args, failure) => run(project, process.execPath, [cli, ...args], failure);
}

function snapshot(project) {
  const files = {};
  function visit(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === '.isolated') continue;
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) visit(file);
      else files[path.relative(project, file)] = hash(file);
    }
  }
  visit(project);
  return files;
}

function seed(project, cli, strict) {
  cli(project, ['init', '--tools', 'codex', '--scope', 'project']);
  const write = (name, text) => {
    const file = path.join(project, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
  };
  for (const file of ['AGENTS.md', 'README.md', 'docs/brief.md', 'docs/shared.md', 'tools/run.mjs',
    '.agents/skills/local/SKILL.md', 'openspec/changes/archive/2025-01-01-sample/prd-review.json',
    'openspec/changes/active/tasks.md', 'openspec/changes/active/design.md',
    'openspec/changes/active/proposal.md', 'openspec/changes/active/prd-review.json',
    'openspec/changes/active/evidence/check.txt', 'openspec/changes/ready/tasks.md']) {
    write(file, file.endsWith('tasks.md') ? (file.includes('active') ? '- [ ] Pending\n' : '- [x] Checked\n') : 'FR-1: Preserve records.\n');
  }
  for (let i = 0; i < 30; i++) write(`openspec/specs/item-${i}/spec.md`, '# Item\n\n## Requirements\n\n### Requirement: Records\nSystem SHALL keep records.\n\n#### Scenario: Save\n- **WHEN** saved\n- **THEN** retained\n');
  cli(project, ['configure', '--prd', 'docs/brief.md', 'docs/shared.md']);
  const binding = path.join(project, 'openspec/aimspec.json');
  const config = JSON.parse(fs.readFileSync(binding));
  config.strictArchive = strict;
  config.specialists.roles.audit = { skill: null, stages: ['verify'], instructions: 'Check counts.' };
  write('openspec/aimspec.json', JSON.stringify(config));
  fs.appendFileSync(path.join(project, 'openspec/config.yaml'), '\n# Preserve project rules\nrules:\n  tasks: [Keep receipts]\n');
}

export async function verifyUpgrades(file, scratch) {
  const candidate = install(path.join(scratch, 'candidate'), file);
  const fresh = path.join(scratch, 'fresh');
  fs.mkdirSync(fresh);
  candidate(fresh, ['init', '--tools', 'codex', '--scope', 'project']);
  const version = JSON.parse(candidate(fresh, ['version', '--json'])).version;
  const previous = [];
  for (const [v, digest] of Object.entries(releases)) {
    const name = `alxpe-aimspec-${v}.tgz`;
    const old = path.join(process.env.AIMSPEC_HISTORY || scratch, name);
    if (!fs.existsSync(old)) run(scratch, 'curl', ['-fsSL', '--retry', '3', '-o', old,
      `https://github.com/AlxPE/AimSpec/releases/download/aimspec-v${v}/${name}`]);
    assert.equal(hash(old), digest, 'Historical package identity mismatch');
    const cli = install(path.join(scratch, 'prefix-' + v), old);
    const project = path.join(scratch, 'project-' + v);
    fs.mkdirSync(project);
    seed(project, cli, v === '0.2.0');
    const config = path.join(project, 'openspec/config.yaml');
    const prior = parse(fs.readFileSync(config, 'utf8'));
    const before = snapshot(project);
    const preview = JSON.parse(candidate(project, ['update', '--dry-run', '--json']));
    assert.equal(preview.workflow.targetVersion, version);
    assert.deepEqual(snapshot(project), before);
    candidate(project, ['update', '--force']);
    const after = snapshot(project);
    const updated = parse(fs.readFileSync(config, 'utf8'));
    assert.deepEqual(updated.rules, prior.rules);
    assert.equal(updated.skillsScope, prior.skillsScope);
    assert.ok(fs.readFileSync(config, 'utf8').includes('# Preserve project rules'));
    const planned = new Set([...preview.workflow.changed, ...preview.changes.map(change => change.path)].map(name => path.normalize(name)));
    for (const [name, digest] of Object.entries(before)) {
      if (planned.has(name) && (name === path.join('openspec', 'config.yaml') ||
          name.startsWith(path.join('openspec', 'extensions', 'aimspec') + path.sep) ||
          name === path.join('.agents', 'skills', 'openspec-archive-change', 'SKILL.md') ||
          name === path.join('.agents', 'skills', 'openspec-update-change', 'SKILL.md') ||
          name === path.join('.agents', 'skills', 'openspec', 'SKILL.md') ||
          name === path.join('.agents', 'skills', 'openspec', 'references', 'answers.md'))) continue;
      assert.equal(after[name], digest, name);
    }
    assert.deepEqual(Object.keys(after).sort(), Object.keys(before).sort());
    candidate(project, ['update', '--force']);
    assert.deepEqual(snapshot(project), after);
    candidate(project, ['list', '--json']);
    candidate(project, ['specialists', '--stage', 'verify', '--risk', 'high', '--json']);
    const configText = fs.readFileSync(config, 'utf8');
    const binding = path.join(project, 'openspec/aimspec.json');
    const original = fs.readFileSync(binding);
    for (const invalid of ['{', '{"version":99}']) {
      fs.writeFileSync(binding, invalid);
      const broken = snapshot(project);
      candidate(project, ['update', '--force'], true);
      assert.deepEqual(snapshot(project), broken);
    }
    fs.writeFileSync(binding, original);
    fs.writeFileSync(config, configText + '\ninvalid: [');
    const broken = snapshot(project);
    candidate(project, ['update', '--force'], true);
    assert.deepEqual(snapshot(project), broken);
    fs.writeFileSync(config, configText);
    assert.deepEqual(snapshot(project), after);
    const custom = path.join(project, '.agents/skills/openspec-archive-change/local.md');
    fs.writeFileSync(custom, 'Custom file');
    const conflict = snapshot(project);
    candidate(project, ['update', '--force'], true);
    assert.deepEqual(snapshot(project), conflict);
    fs.unlinkSync(custom);
    previous.push(cli);
    console.log(`Passed ${v} → ${version}, repeat, conflict and preservation`);
  }
  const chain = path.join(scratch, 'chain');
  fs.mkdirSync(chain);
  seed(chain, previous[0], false);
  for (const cli of [...previous.slice(1), candidate]) cli(chain, ['update', '--force']);
  const before = snapshot(chain);
  candidate(chain, ['update', '--force']);
  assert.deepEqual(snapshot(chain), before);
  console.log('Passed sequential upgrades');
}
