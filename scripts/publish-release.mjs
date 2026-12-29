import { execFileSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { gate } from './release-gate.mjs';

const [file, previous, approvedDigest, reviewer] = process.argv.slice(2);
const { version } = JSON.parse(fs.readFileSync('package.json'));
const tag = `aimspec-v${version}`;
const repo = 'AlxPE/AimSpec';
const output = (command, ...args) => execFileSync(command, args, { encoding: 'utf8' }).trim();
const git = (...args) => output('git', ...args);
const gh = (...args) => output('gh', ...args, '-R', repo);
const hash = () => createHash('sha256').update(fs.readFileSync(file)).digest('hex');

if (!file || !previous || !reviewer || !/^[a-f0-9]{64}$/.test(approvedDigest) ||
    path.basename(file) !== `alxpe-aimspec-${version}.tgz` || hash() !== approvedDigest) {
  throw new Error('Supply the exact package, previous tag, independently reviewed SHA256 and reviewer reference.');
}
const head = git('rev-parse', 'HEAD');
const branch = output('gh', 'api', `repos/${repo}`, '--jq', '.default_branch');
if (branch !== 'codex/aimspec' || git('status', '--porcelain') ||
    git('ls-remote', 'origin', 'refs/heads/' + branch).split('\t')[0] !== head ||
    git('ls-remote', 'origin', 'refs/tags/' + tag)) throw new Error('Require clean merged MAIN and an unused tag.');
const checks = JSON.parse(gh('run', 'list', '--commit', head, '--json', 'workflowName,conclusion,status'));
if (!checks.some(run => run.workflowName === 'AimSpec CI' && run.conclusion === 'success') ||
    checks.some(run => run.status !== 'completed' || run.conclusion === 'failure')) throw new Error('Await successful merged CI.');
const rebuild = fs.mkdtempSync(path.join(os.tmpdir(), 'aimspec-rebuild-'));
try {
  output(process.execPath, 'build.js');
  output('npm', 'pack', '--ignore-scripts', '--pack-destination', rebuild);
  const rebuilt = fs.readFileSync(path.join(rebuild, path.basename(file)));
  if (!rebuilt.equals(fs.readFileSync(file))) throw new Error('Rebuilt package differs from reviewed bytes.');
} finally {
  fs.rmSync(rebuild, { recursive: true, force: true });
}
if (await gate(path.resolve(file), previous) !== approvedDigest || hash() !== approvedDigest) throw new Error('Review digest mismatch.');
git('tag', '-a', tag, '-m', `AimSpec ${version}`, head);
git('push', 'origin', 'refs/tags/' + tag);
if (git('ls-remote', 'origin', 'refs/tags/' + tag + '^{}').split('\t')[0] !== head) throw new Error('Remote tag mismatch.');
console.log(gh('release', 'create', tag, file, '--verify-tag', '--prerelease', '--title', `AimSpec ${version}`,
  '--notes', `See CHANGELOG.md at this tag. SHA256: ${approvedDigest}. Independent privacy review: ${reviewer}.`));
