import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { expectedSkillFiles, projectSkillText } from '../core/skill-installer.js';
import { normalizeGeneratedFile } from '../core/shared/generated-fingerprint.js';
import { AI_TOOLS } from '../core/config.js';
import { resolveSharedSkillsDir, resolveSkillLinkDir, resolveFormerOwnSkillsDir } from '../core/shared/skill-paths.js';

// Exact older template bytes from published 0.1.0–0.1.2 and 0.2.0,
// including Eve's frontmatter variant. Hashes are scoped to the generated path.
const historical = new Map([
  ['openspec/SKILL.md', new Set([
    '2454c6163c69e369adda10d6bba21cf567307760dad91fbdede064083713616d',
    '428d6f566de8f74abe2afb24847660bc3ea2dbbf12dbf2b774b7ba306a2d1035',
  ])],
  ['openspec/references/answers.md', new Set([
    '7a1028e4a08f8beeab94cdbef710ade822f23964bc6f83e204b27d4237fa0380',
  ])],
  ['openspec-update-change/SKILL.md', new Set([
    '374ddeb3cb8870f245a05e02d65cca315ec3d32670fb436536b7fedd71063ec9',
    '90f6a9b7764d7099a7feb19bcfa0ca97cc4c3bcb132301e5cf0b757aaab53d0b',
  ])],
  ['openspec-archive-change/SKILL.md', new Set([
    'f0796b450a6a3840848bb570826727c87e75689081782f7eb1abafa8e9e4f202',
    'eafc65209568a8ae98b693666344275fd22bc1528a5813683c6b96ecf54d3dfc',
    'fae3d92d12645cbd1a349dd59e2d2e33546941e1b442273a43e5761fc3a78398',
    'df1aadb1847679eb3c480eaadb74056e798a3016496de6beb73d2929db7aea81',
  ])],
  ['openspec-bulk-archive-change/SKILL.md', new Set([
    'd088572868ad095c085b9dd634e6d26b416725f99bc74fc12bb0b63e9d3f41bf',
    '07a46633e23c7f153367903c0934916becc48e73d434e618ce1f6f77a019d7f1',
    'c5513d1ea11aa8660898ea5f6199e239d8c149cde18e6b8b3086ee9e12eed0f7',
    'edeefca9d09d1f3ba5171151fd437fdb3ae4ffe050a25ab9663af5f790a7a214',
  ])],
]);

function conflict(file: string): never {
  throw new Error(`Skill ownership conflict: ${file}. Back up custom content, restore the original generated skill and retry.`);
}

function checkFiles(dir: string, name: string, expected: Map<string, string>, prefix = '') {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    const relative = prefix + entry.name;
    if (entry.isDirectory() && [...expected.keys()].some(key => key.startsWith(relative + '/'))) {
      checkFiles(file, name, expected, relative + '/');
      continue;
    }
    if (!entry.isFile() || !expected.has(relative) || fs.statSync(file).nlink !== 1) conflict(file);
    const text = normalizeGeneratedFile(fs.readFileSync(file, 'utf8'));
    if (text === expected.get(relative)) continue;
    if (relative === 'SKILL.md' && text === projectSkillText('eve', expected.get(relative)!)) continue;
    if (historical.get(name + '/' + relative)?.has(createHash('sha256').update(text).digest('hex'))) continue;
    conflict(file);
  }
}

/** The upstream installer replaces directories wholesale, including unlisted files. */
export function checkSkillOwnership(root: string, version: string) {
  const shared = resolveSharedSkillsDir(root);
  const dirs = new Set([shared]);
  for (const tool of AI_TOOLS) {
    for (const dir of [resolveSkillLinkDir(root, tool), resolveFormerOwnSkillsDir(root, tool)]) {
      if (dir) dirs.add(dir);
    }
    for (const old of tool.legacySkillsDirs ?? []) dirs.add(path.join(root, old, 'skills'));
  }
  const skills = expectedSkillFiles(version);
  for (const dir of dirs) {
    if (!fs.existsSync(dir)) continue;
    if (path.relative(fs.realpathSync(dir), path.join(fs.realpathSync(root), path.relative(root, dir)))) conflict(dir);
    for (const [name, files] of skills) {
      const spot = path.join(dir, name);
      const stat = fs.lstatSync(spot, { throwIfNoEntry: false });
      if (!stat) continue;
      if (stat.isSymbolicLink() && dir !== shared &&
          path.resolve(dir, fs.readlinkSync(spot)) === path.join(shared, name)) continue;
      if (!stat.isDirectory()) conflict(spot);
      checkFiles(spot, name, files);
    }
  }
}
