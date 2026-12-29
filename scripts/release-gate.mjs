import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { auditEntries, privacyFindings, assertPackHooks } from './audit-package.mjs';
import { verifyUpgrades } from './verify-upgrades.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const run = (command, args, cwd = root) => execFileSync(command, args, { cwd, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
const sha = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');

export function auditSource(base) {
  const changed = run('git', ['diff', '--name-only', '--diff-filter=ACMRT', '-z', base]).split('\0').filter(Boolean);
  const untracked = run('git', ['ls-files', '--others', '--exclude-standard', '-z']).split('\0').filter(Boolean);
  const findings = [];
  for (const name of [...changed, ...untracked]) {
    const file = path.join(root, name);
    if (!fs.lstatSync(file).isFile()) throw new Error('Unexpected non-file in source changes.');
    findings.push(...privacyFindings(name, fs.readFileSync(file)));
  }
  if (findings.length) throw new Error(findings.join('\n'));
}

export function auditArchive(file, directory) {
  const names = run('tar', ['-tzf', file]).trim().split('\n');
  const details = run('tar', ['-tvzf', file]).trim().split('\n');
  if (details.length !== names.length || details.some(line => !line.startsWith('-')) ||
      names.some(name => !/^package\/[a-zA-Z0-9_./-]+$/.test(name) || name.split('/').includes('..')) ||
      new Set(names).size !== names.length) throw new Error('Unsafe package entries.');
  fs.mkdirSync(directory);
  run('tar', ['-xzf', file, '-C', directory]);
  const entries = names.map(name => ({ path: name.slice('package/'.length) }));
  const findings = auditEntries(entries, name => fs.readFileSync(path.join(directory, 'package', name)));
  if (findings.length) throw new Error(findings.join('\n'));
  const manifest = JSON.parse(fs.readFileSync(path.join(directory, 'package/package.json'), 'utf8'));
  assertPackHooks(manifest);
  const source = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  if (manifest.name !== source.name || manifest.version !== source.version ||
      manifest.bin?.aimspec !== './bin/aimspec.js') throw new Error('Distribution identity mismatch.');
  return entries.length;
}

export async function gate(file, base, verify = verifyUpgrades) {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'aimspec-gate-'));
  try {
    auditSource(base);
    const bytes = sha(file);
    const count = auditArchive(file, path.join(scratch, 'inspect'));
    await verify(file, scratch);
    if (sha(file) !== bytes) throw new Error('Package changed during verification.');
    console.log(`Verified ${count} files and historical upgrades. SHA256 ${bytes}`);
    return bytes;
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true });
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [file, base] = process.argv.slice(2);
  if (!file || !base) throw new Error('Usage: node scripts/release-gate.mjs <packed tarball> <previous tag>');
  await gate(path.resolve(file), base);
}
