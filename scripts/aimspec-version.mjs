import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)));
const tag = `aimspec-v${version}`;
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
if (process.env.GITHUB_REF_TYPE === 'tag' && process.env.GITHUB_REF_NAME !== tag) {
  throw new Error(`Expected release tag ${tag} for this package.`);
}
if (git('tag', '--list', tag) && (git('rev-list', '-1', tag) !== git('rev-parse', 'HEAD') ||
    git('status', '--porcelain', '--untracked-files=no'))) {
  throw new Error(`${tag} already exists. Choose an unused AimSpec version before packaging changes.`);
}
console.log(`AimSpec release identity checked: ${tag}`);
