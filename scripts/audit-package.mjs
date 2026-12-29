#!/usr/bin/env node
/** Inspect npm's exact package plan; npm 10 may run the reviewed prepare/build hook. */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const packageRoot = fileURLToPath(new URL('../', import.meta.url));
const assets = new Set([
  'README.md', 'LICENSE', 'NOTICE', 'UPSTREAM.md', 'package.json',
  'bin/aimspec.js', 'docs/aimspec.md',
  'schemas/spec-driven/schema.yaml',
  ...['proposal', 'spec', 'design', 'tasks'].map(name => `schemas/spec-driven/templates/${name}.md`),
  ...['LICENSE', 'NOTICE', 'defaults.yaml', 'prd/policy.md', 'prd/check.mjs',
    'specialists/routing-policy.md', ...['product', 'engineering', 'review'].map(role => `specialists/roles/${role}.md`)]
    .map(name => `extensions/team-workflow/${name}`),
]);
const credentials = [
  /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/,
  /\bgh[pousr]_[A-Za-z0-9]{30,}\b/,
  /\bgithub_pat_[A-Za-z0-9_]{40,}\b/,
  /\bAKIA[A-Z0-9]{16}\b/,
  /\b(?:sk_live_|sk-proj-)[A-Za-z0-9_-]{20,}\b/,
];

export function assertPackHooks(manifest) {
  const hooks = ['prepack', 'postpack'].filter(name => manifest.scripts?.[name]);
  if (manifest.scripts?.prepare && manifest.scripts.prepare !== 'node build.js') hooks.push('prepare');
  if (hooks.length) throw new Error(`Package audit refuses unreviewed packaging hooks: ${hooks.join(', ')}.`);
}

export function privacyFindings(name, bytes) {
  const text = bytes.toString('utf8');
  const findings = [];
  if (credentials.some(rule => rule.test(text)) ||
      /(?:bearer\s+[a-z0-9._-]{24,}|(?:password|api[_-]?key|secret|token)\s*[:=]\s*["'][a-z0-9._-]{24,}["'])/i.test(text)) {
    findings.push(`${name}: credential pattern; inspect locally`);
  }
  const emails = text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) ?? [];
  const safeEmail = email => email === 'git@github.com' || /@(?:example\.(?:com|org|net)|[^@]+\.(?:example|test|invalid))$/.test(email);
  if (emails.some(email => !safeEmail(email))) findings.push(`${name}: non-example email address; inspect locally`);
  const homes = text.match(/\/(?:Users|home)\/[^\s/"'`<>]+/g) ?? [];
  if (homes.some(home => !/\/(?:you|user|example|test)$/.test(home)) ||
      /[a-z]:\\Users\\[^\s\\]+/i.test(text)) findings.push(`${name}: non-example home path; inspect locally`);
  if (/\b(?:customer|adopter|private project|private repository|internal host|personal email)\s*[:=]\s*["']?[a-z0-9][a-z0-9_.-]+/i.test(text) ||
      /\b(?:[a-z0-9-]+\.)+(?:internal|corp|lan)\b/i.test(text)) findings.push(`${name}: private identifier; inspect locally`);
  return findings;
}

export function auditEntries(entries, readFile) {
  const findings = [];
  const seen = new Set();
  for (const { path: name } of entries) {
    if (seen.has(name) || name.split('/').some(part => !part || part === '.' || part === '..')) {
      findings.push('Duplicate or unsafe package path');
      continue;
    }
    seen.add(name);
    const runtime = /^dist\/(?!.*(?:^|\/)__tests__\/).*\.(?:js|d\.ts)$/.test(name) && !/\.test\./.test(name);
    if (!assets.has(name) && !runtime) findings.push(`${name}: unexpected package file`);
    findings.push(...privacyFindings(name, readFile(name)));
  }
  for (const name of ['LICENSE', 'NOTICE', 'UPSTREAM.md', 'bin/aimspec.js', 'dist/aimspec/cli.js', 'extensions/team-workflow/LICENSE', 'extensions/team-workflow/NOTICE']) {
    if (!seen.has(name)) findings.push(`${name}: required release file is missing`);
  }
  return findings;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  assertPackHooks(JSON.parse(fs.readFileSync(path.join(packageRoot, 'package.json'), 'utf8')));
  const output = execFileSync(process.platform === 'win32' ? 'npm.cmd' : 'npm',
    ['pack', '--dry-run', '--ignore-scripts', '--foreground-scripts=false', '--json'], { cwd: packageRoot, encoding: 'utf8', shell: process.platform === 'win32' });
  const [pack] = JSON.parse(output);
  const findings = auditEntries(pack.files, name => {
    const file = fs.realpathSync(path.resolve(packageRoot, name));
    if (!file.startsWith(fs.realpathSync(packageRoot) + path.sep)) throw new Error('Package file escapes repository');
    return fs.readFileSync(file);
  });
  if (findings.length) {
    console.error(findings.join('\n'));
    process.exitCode = 1;
  } else {
    console.log(`Package audit passed: ${pack.files.length} files; allowlist, required notices and privacy/credential patterns checked.`);
    console.log('Pattern checks are a guardrail, not proof of complete secret absence.');
  }
}
