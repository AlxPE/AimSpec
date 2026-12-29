import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const BINDING = 'openspec/aimspec.json';
export const STAGES = ['explore', 'propose', 'specs', 'design', 'apply', 'verify', 'reconcile', 'archive'] as const;
export type Stage = typeof STAGES[number];
export interface RoleBinding { skill: string | null; required?: boolean; enabled?: boolean; stages?: string[]; topics?: string[]; instructions?: string }
export interface AimSpecConfig {
  version: 1;
  strictArchive?: boolean;
  prd: { documents: string[]; policy: string };
  specialists: { enabled: boolean; roles: Record<string, RoleBinding>; independentReviewRisks?: string[] };
}

/** Resolve an existing project-local input; paths cannot traverse or link outside. */
export function localFile(root: string, relative: string): string {
  root = fs.realpathSync(root);
  if (typeof relative !== 'string' || !relative || path.isAbsolute(relative) || relative.includes('\\')) throw new Error('Expected a repository-relative path.');
  const full = path.resolve(root, relative);
  if (!full.startsWith(root + path.sep)) throw new Error('Path leaves the selected project.');
  const real = fs.realpathSync(full);
  if (!real.startsWith(root + path.sep) || !fs.statSync(real).isFile()) throw new Error('Input must be a file inside the selected project.');
  return full;
}

export function readAimSpecConfig(root: string): AimSpecConfig {
  let config: AimSpecConfig;
  try { config = JSON.parse(fs.readFileSync(localFile(root, BINDING), 'utf8')); }
  catch (error) { throw new Error(`Read ${BINDING} after aimspec init: ${(error as Error).message}`); }
  return validateBinding(root, config);
}

export function validateBinding(root: string, config: AimSpecConfig, stagedPolicy?: string): AimSpecConfig {
  if (!config || typeof config !== 'object') throw new Error('Invalid AimSpec binding configuration.');
  if (config.strictArchive !== undefined && typeof config.strictArchive !== 'boolean') {
    throw new Error('Set strictArchive to true or false in openspec/aimspec.json.');
  }
  if (config.version !== 1 || !config.prd || !Array.isArray(config.prd.documents) ||
      config.prd.documents.some(x => typeof x !== 'string' || !x) || new Set(config.prd.documents).size !== config.prd.documents.length ||
      typeof config.prd.policy !== 'string' || !config.specialists || typeof config.specialists.enabled !== 'boolean' ||
      !config.specialists.roles || typeof config.specialists.roles !== 'object' || Array.isArray(config.specialists.roles)) {
    throw new Error('Invalid AimSpec binding configuration; see docs/aimspec.md.');
  }
  if (config.prd.policy !== stagedPolicy) localFile(root, config.prd.policy);
  for (const [id, role] of Object.entries(config.specialists.roles)) {
    if (!/^[a-z][a-z0-9-]*$/.test(id) || !role || typeof role !== 'object' || Array.isArray(role) ||
        (role.skill !== undefined && role.skill !== null && typeof role.skill !== 'string') ||
        (role.required !== undefined && typeof role.required !== 'boolean') ||
        (role.enabled !== undefined && typeof role.enabled !== 'boolean') ||
        (role.stages !== undefined && (!Array.isArray(role.stages) || role.stages.some(s => !STAGES.includes(s as Stage)))) ||
        (role.topics !== undefined && (!Array.isArray(role.topics) || role.topics.some(s => typeof s !== 'string' || !s))) ||
        (role.instructions !== undefined && typeof role.instructions !== 'string')) throw new Error(`Invalid specialist role: ${id}`);
    if (role.skill === undefined) role.skill = null;
  }
  const risks = config.specialists.independentReviewRisks;
  if (risks !== undefined && (!Array.isArray(risks) || risks.some(r => !['low', 'medium', 'high'].includes(r)))) throw new Error('Invalid independent review risk levels.');
  return config;
}

export function configurePrds(root: string, documents: string[]): AimSpecConfig {
  const before = fs.readFileSync(localFile(root, BINDING), 'utf8');
  const config = readAimSpecConfig(root);
  if (!documents.length || new Set(documents).size !== documents.length) throw new Error('Select one or more distinct existing PRD paths.');
  for (const doc of documents) localFile(root, doc);
  const file = localFile(root, BINDING);
  const stat = fs.lstatSync(file);
  if (!stat.isFile() || stat.isSymbolicLink() || stat.nlink !== 1) throw new Error('Binding must be a single-link regular file.');
  config.prd.documents = documents;
  replaceFile(file, JSON.stringify(config, null, 2) + '\n', before);
  return config;
}

/** Keep the old file readable until its complete replacement is ready. */
export function replaceFile(file: string, content: string, before: string | undefined) {
  const temporary = path.join(path.dirname(file), `.aimspec-${randomUUID()}.tmp`);
  const mode = before === undefined ? 0o644 : fs.statSync(file).mode & 0o777;
  const fd = fs.openSync(temporary, 'wx', mode);
  try {
    try {
      fs.writeFileSync(fd, content);
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }
    const current = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : undefined;
    if (current !== before) throw new Error(`Concurrent edit: ${file}. Inspect the file and retry.`);
    fs.renameSync(temporary, file);
    if (fs.readFileSync(file, 'utf8') !== content) throw new Error(`Verification failed: ${file}. Inspect and restore from backup.`);
  } finally {
    fs.rmSync(temporary, { force: true });
  }
}
