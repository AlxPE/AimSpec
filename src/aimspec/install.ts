import { localFile, replaceFile, validateBinding, type AimSpecConfig } from './configuration.js';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { parseDocument } from 'yaml';

const bundle = fileURLToPath(new URL('../../extensions/team-workflow/', import.meta.url));
const installed = 'openspec/extensions/aimspec';
const start = '<!-- AIMSPEC:CONTEXT:START -->';
const end = '<!-- AIMSPEC:CONTEXT:END -->';
const digest = (value: string | Buffer) => crypto.createHash('sha256').update(value).digest('hex');
const canonical = (value: unknown): string => JSON.stringify(value, (_key, child) =>
  child && typeof child === 'object' && !Array.isArray(child)
    ? Object.fromEntries(Object.entries(child).sort(([a], [b]) => a.localeCompare(b))) : child);
const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const fail = (message: string): never => { throw new Error(`AimSpec installation: ${message}`); };

interface Manifest {
  version: 1;
  installedVersion?: string;
  files: Record<string, string>;
  contextHash: string;
  actionHashes: Record<string, string>;
  triggerHashes?: string[];
}

/** Inspect every existing ancestor and final file without following project symlinks. */
function safePath(root: string, relative: string): string {
  if (!relative || path.isAbsolute(relative) || relative.includes('\\')) fail(`Unsafe path: ${relative}`);
  const full = path.resolve(root, relative);
  if (!full.startsWith(root + path.sep)) fail(`Path leaves project: ${relative}`);
  const parts = path.relative(root, full).split(path.sep);
  let current = root;
  parts.forEach((part, index) => {
    current = path.join(current, part);
    let stat: fs.Stats;
    try { stat = fs.lstatSync(current); }
    catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return; throw error; }
    if (stat.isSymbolicLink()) fail(`Symlink is not allowed: ${relative}`);
    if (index < parts.length - 1 && !stat.isDirectory()) fail(`Parent is not a directory: ${relative}`);
    if (index === parts.length - 1 && (!stat.isFile() || stat.nlink !== 1)) {
      fail(`Target must be a single-link regular file: ${relative}`);
    }
  });
  return full;
}

function read(root: string, name: string): string | undefined {
  const full = safePath(root, name);
  if (!fs.existsSync(full)) return undefined;
  if (fs.statSync(full).size > 1024 * 1024) fail(`File exceeds 1 MiB: ${name}`);
  return fs.readFileSync(full, 'utf8');
}

function sourceFiles(dir: string, prefix = ''): Record<string, string> {
  const result: Record<string, string> = {};
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const name = prefix ? `${prefix}/${entry.name}` : entry.name;
    const full = path.join(dir, entry.name);
    if (entry.isSymbolicLink()) fail(`Bundled symlink is not supported: ${name}`);
    if (entry.isDirectory()) Object.assign(result, sourceFiles(full, name));
    else if (entry.isFile()) {
      if (fs.statSync(full).size > 1024 * 1024) fail(`Bundled file exceeds 1 MiB: ${name}`);
      result[name] = fs.readFileSync(full, 'utf8');
    } else fail(`Unsupported bundled asset: ${name}`);
  }
  return result;
}

function parseYaml(text: string, name: string) {
  const document = parseDocument(text);
  if (document.errors.length) fail(`Invalid YAML in ${name}: ${document.errors[0].message}`);
  const value: unknown = document.toJSON();
  if (value !== null && !object(value)) fail(`Expected a YAML object in ${name}`);
  return { document, value: (value ?? {}) as Record<string, unknown> };
}

function parseManifest(text: string | undefined): Manifest | undefined {
  if (text === undefined) return undefined;
  let value: unknown;
  try { value = JSON.parse(text); } catch { fail('Invalid installed manifest JSON'); }
  if (!object(value) || value.version !== 1 || !object(value.files) ||
      !object(value.actionHashes) || typeof value.contextHash !== 'string') fail('Invalid installed manifest');
  const manifest = value as Record<string, unknown>;
  if (manifest.installedVersion !== undefined && (typeof manifest.installedVersion !== 'string' ||
      !/^0\.\d+\.\d+$/.test(manifest.installedVersion))) fail('Unsupported installed version');
  const files = manifest.files as Record<string, unknown>;
  const actionHashes = manifest.actionHashes as Record<string, unknown>;
  for (const entry of [...Object.values(files), ...Object.values(actionHashes), manifest.contextHash]) {
    if (typeof entry !== 'string' || !/^[a-f0-9]{64}$/.test(entry)) fail('Invalid manifest hash');
  }
  if (manifest.triggerHashes !== undefined && (!Array.isArray(manifest.triggerHashes) ||
      manifest.triggerHashes.some(entry => typeof entry !== 'string' || !/^[a-f0-9]{64}$/.test(entry)))) {
    fail('Invalid managed trigger hashes');
  }
  for (const name of Object.keys(files)) {
    if (name === 'manifest.json' || name.startsWith('/') || name.includes('\\') ||
        name.split('/').some(part => !part || part === '.' || part === '..')) fail('Unsafe manifest asset path');
  }
  return value as unknown as Manifest;
}

/** Install the reusable bundle only; product requirements are never generated. */
export function installAimSpec(root: string, options: { dryRun?: boolean; version?: string } = {}) {
  const supplied = path.resolve(root);
  if (!fs.existsSync(supplied) || fs.lstatSync(supplied).isSymbolicLink() || !fs.statSync(supplied).isDirectory()) {
    fail('Project root must be an existing real directory');
  }
  root = fs.realpathSync(supplied);
  const assets = sourceFiles(bundle);
  if (!assets['defaults.yaml']) fail('Missing bundled defaults.yaml');
  const defaults = parseYaml(assets['defaults.yaml'], 'bundled defaults.yaml').value;
  if (typeof defaults.context !== 'string' || !defaults.context.trim() || !object(defaults.lifecycle) ||
      !object(defaults.lifecycle.actions) || !Array.isArray(defaults.lifecycle.triggers)) fail('Invalid bundled workflow defaults');
  const defaultContext = defaults.context as string;
  const defaultLifecycle = defaults.lifecycle as Record<string, unknown>;
  const actions = defaultLifecycle.actions as Record<string, unknown>;
  const triggers = defaultLifecycle.triggers as Array<Record<string, unknown>>;
  if (!object(actions['aimspec-reconcile-prd']) || !object(actions['aimspec-specialists'])) fail('Missing required AimSpec lifecycle actions');
  for (const trigger of triggers) {
    if (!object(trigger) || typeof trigger.action !== 'string' || typeof trigger.on !== 'string' ||
        !Object.hasOwn(actions, trigger.action)) fail('Invalid bundled lifecycle trigger');
  }
  const manifestName = `${installed}/manifest.json`;
  const previous = parseManifest(read(root, manifestName));
  const targetVersion = options.version ?? previous?.installedVersion;
  if (previous?.installedVersion && targetVersion &&
      previous.installedVersion.localeCompare(targetVersion, 'en', { numeric: true }) > 0) {
    fail('Downgrade refused. Restore the matching CLI or a complete project backup.');
  }
  const writes = new Map<string, { content: string; before: string | undefined }>();
  const preserved = new Set<string>();
  function plan(name: string, content: string) {
    const before = read(root, name);
    if (before === content) preserved.add(name);
    else writes.set(name, { content, before });
  }

  // Validate runtime asset ownership before planning any mutations.
  const fileHashes = { ...previous?.files };
  for (const [name, content] of Object.entries(assets)) {
    if (name === 'manifest.json') fail('Bundled manifest.json is reserved');
    const target = `${installed}/${name}`;
    const before = read(root, target);
    if (before !== undefined && before !== content && digest(before) !== previous?.files[name]) {
      fail(`Local extension edit conflicts with update: ${target}`);
    }
    plan(target, content);
    fileHashes[name] = digest(content);
  }
  for (const name of Object.keys(previous?.files ?? {})) {
    const target = `${installed}/${name}`;
    const before = read(root, target);
    if (before === undefined || (digest(before) !== previous!.files[name] && before !== assets[name])) {
      fail(`Managed asset changed or missing: ${target}`);
    }
    if (!Object.hasOwn(assets, name)) preserved.add(target);
  }

  const bindingName = 'openspec/aimspec.json';
  const existingBinding = read(root, bindingName);
  if (existingBinding !== undefined) {
    let value: unknown;
    try { value = JSON.parse(existingBinding); } catch { fail('Invalid openspec/aimspec.json'); }
    if (!object(value) || value.version !== 1) fail('Unsupported openspec/aimspec.json version');
    if (object(value) && value.strictArchive !== undefined && typeof value.strictArchive !== 'boolean') fail('strictArchive must be true or false.');
    const binding = validateBinding(root, value as unknown as AimSpecConfig, `${installed}/prd/policy.md`);
    for (const document of binding.prd.documents) localFile(root, document);
    preserved.add(bindingName);
  } else {
    if (previous) fail('Missing openspec/aimspec.json. Restore the original binding before retrying.');
    plan(bindingName, JSON.stringify({
      version: 1,
      strictArchive: true,
      prd: { documents: [], policy: `${installed}/prd/policy.md` },
      specialists: { enabled: true, roles: { product: { skill: null }, engineering: { skill: null }, review: { skill: null } } },
    }, null, 2) + '\n');
  }

  if (read(root, 'openspec/config.yaml') !== undefined && read(root, 'openspec/config.yml') !== undefined) fail('Conflicting config.yaml and config.yml. Reconcile them before retrying.');
  const configName = read(root, 'openspec/config.yaml') !== undefined ? 'openspec/config.yaml'
    : read(root, 'openspec/config.yml') !== undefined ? 'openspec/config.yml' : 'openspec/config.yaml';
  const originalConfig = read(root, configName);
  const { document, value: config } = parseYaml(originalConfig ?? 'schema: spec-driven\n', configName);
  if (config.context !== undefined && typeof config.context !== 'string') fail('Project context must be a string');
  const context = (config.context as string | undefined) ?? '';
  const block = `${start}\n${defaultContext.trim()}\n${end}`;
  const starts = context.split(start).length - 1;
  const ends = context.split(end).length - 1;
  if (starts !== ends || starts > 1 || (starts && context.indexOf(end) < context.indexOf(start))) fail('Malformed managed context block');
  let nextContext: string;
  if (starts) {
    const from = context.indexOf(start);
    const to = context.indexOf(end) + end.length;
    const current = context.slice(from, to);
    if (current !== block && digest(current) !== previous?.contextHash) fail('Locally edited AimSpec context conflicts with update');
    nextContext = context.slice(0, from) + block + context.slice(to);
  } else nextContext = context ? `${context.replace(/\n*$/, '')}\n\n${block}` : block;
  document.set('context', nextContext);
  if (config.lifecycle !== undefined && !object(config.lifecycle)) fail('Project lifecycle must be an object');
  const lifecycle = (config.lifecycle ?? {}) as Record<string, unknown>;
  if (lifecycle.actions !== undefined && !object(lifecycle.actions)) fail('Project lifecycle actions must be an object');
  if (lifecycle.triggers !== undefined && !Array.isArray(lifecycle.triggers)) fail('Project lifecycle triggers must be an array');
  const existingActions = (lifecycle.actions ?? {}) as Record<string, unknown>;
  const actionHashes: Record<string, string> = {};
  for (const [name, action] of Object.entries(actions)) {
    const before = existingActions[name];
    if (before !== undefined && canonical(before) !== canonical(action) && digest(canonical(before)) !== previous?.actionHashes[name]) {
      fail(`Existing lifecycle action conflicts: ${name}`);
    }
    document.setIn(['lifecycle', 'actions', name], action);
    actionHashes[name] = digest(canonical(action));
  }
  const existingTriggers = (lifecycle.triggers ?? []) as unknown[];
  const mergedTriggers: unknown[] = [];
  for (const trigger of existingTriggers) {
    if (!object(trigger) || typeof trigger.action !== 'string' || typeof trigger.on !== 'string') fail('Invalid project lifecycle trigger');
    const entry = trigger as Record<string, unknown>;
    if (Object.hasOwn(actions, entry.action as string) && !triggers.some(candidate => canonical(candidate) === canonical(entry))) {
      if (previous?.triggerHashes?.includes(digest(canonical(entry)))) continue;
      fail(`Existing AimSpec lifecycle trigger conflicts: ${entry.action}`);
    }
    mergedTriggers.push(entry);
  }
  for (const trigger of triggers) if (!mergedTriggers.some(candidate => canonical(candidate) === canonical(trigger))) mergedTriggers.push(trigger);
  document.setIn(['lifecycle', 'triggers'], mergedTriggers);
  const updated = document.toString();
  if (originalConfig !== undefined && canonical(parseYaml(updated, configName).value) === canonical(config)) {
    preserved.add(configName);
  } else {
    plan(configName, updated);
  }
  plan(manifestName, JSON.stringify({ version: 1, installedVersion: targetVersion, files: fileHashes, contextHash: digest(block), actionHashes, triggerHashes: triggers.map(trigger => digest(canonical(trigger))) }, null, 2) + '\n');

  // Complete preflight: all conflicts, file types and parents are checked before mkdir/write.
  for (const [name, write] of writes) {
    if (read(root, name) !== write.before) fail(`File changed during installation preflight: ${name}`);
  }
  if (!options.dryRun) for (const [name, write] of writes) {
    const full = safePath(root, name);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    replaceFile(full, write.content, write.before);
  }
  return {
    previousVersion: previous?.installedVersion ?? (previous ? 'legacy (unrecorded)' : null),
    targetVersion,
    verified: !options.dryRun,
    changed: [...writes.keys()].sort(),
    preserved: [...preserved].sort(),
  };
}
