#!/usr/bin/env node
// Project extension: records review identity; never generates or edits PRD prose.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const CONFIG = 'openspec/aimspec.json';
const RECEIPT = 'prd-review.json';
const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const fail = message => { throw new Error(message); };

function localPath(root, name) {
  if (typeof name !== 'string' || !name || path.isAbsolute(name) || name.includes('\\')) {
    fail('Expected a non-empty repository-relative path.');
  }
  const full = path.resolve(root, name);
  if (!full.startsWith(root + path.sep)) fail(`Path leaves the repository: ${name}`);
  const real = fs.realpathSync(full);
  if (!real.startsWith(root + path.sep)) fail(`Symlink leaves the repository: ${name}`);
  return { full, name: path.relative(root, full).split(path.sep).join('/') };
}

function snapshot(root, name) {
  const file = localPath(root, name);
  const stat = fs.statSync(file.full);
  if (!stat.isFile() || stat.size > 10 * 1024 * 1024) fail(`Not a bounded review file: ${name}`);
  return { path: file.name, sha256: hash(fs.readFileSync(file.full)) };
}

function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch { fail(`Missing or invalid JSON: ${file}`); }
}

function plainReceipt(file) {
  const stat = fs.lstatSync(file);
  if (!stat.isFile() || stat.isSymbolicLink() || stat.nlink !== 1) {
    fail('Review record must be a single-link regular file, not a symlink or hard link.');
  }
}

function reviewMetadata(value) {
  if (!value || !['updated', 'no-impact'].includes(value.outcome)) fail('Review outcome must be updated or no-impact.');
  if (typeof value.rationale !== 'string' || value.rationale.trim().length < 12) fail('Review needs a specific rationale.');
  for (const key of ['sections', 'inputs']) {
    if (!Array.isArray(value[key]) || value[key].some(v => typeof v !== 'string' || !v.trim())) {
      fail(`Review ${key} must be an array of non-empty strings.`);
    }
    if (new Set(value[key]).size !== value[key].length) fail(`Duplicate review ${key}.`);
  }
  if (!value.sections.length) fail('Name the reviewed PRD sections or requirement IDs.');
  if (!['passed', 'fixed'].includes(value.consistency)) fail('Consistency must be passed or fixed; blocked/missing review cannot close.');
  const clarification = value.clarification;
  if (!clarification || !['not-needed', 'resolved'].includes(clarification.status) ||
      typeof clarification.summary !== 'string' || clarification.summary.trim().length < 8) {
    fail('Clarification must be not-needed or resolved with a specific summary; ask the owner and wait when blocked.');
  }
  return { outcome: value.outcome, rationale: value.rationale, sections: value.sections, inputs: value.inputs,
    consistency: value.consistency, clarification: { status: clarification.status, summary: clarification.summary } };
}

function changeFiles(root, dir, receiptFile, result = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const full = path.join(dir, entry.name);
    if (entry.isSymbolicLink()) fail('Symlinks inside a change are not supported by this checker.');
    if (entry.isDirectory()) changeFiles(root, full, receiptFile, result);
    else if (entry.isFile() && full !== receiptFile) {
      result.push(snapshot(root, path.relative(root, full)));
      if (result.length > 1000) fail('Change exceeds the bounded review file limit.');
    }
  }
  return result;
}

function configuredSkillInputs(root, specialists) {
  if (!specialists || typeof specialists.enabled !== 'boolean' || !specialists.roles ||
      typeof specialists.roles !== 'object' || Array.isArray(specialists.roles)) {
    fail('Invalid specialist binding configuration.');
  }
  if (!specialists.enabled) return [];
  const inputs = new Map();
  for (const [id, role] of Object.entries(specialists.roles)) {
    if (!role || typeof role !== 'object' || Array.isArray(role)) fail(`Invalid specialist role: ${id}`);
    if (role.enabled === false || role.skill === undefined || role.skill === null) continue;
    try {
      const file = snapshot(root, role.skill);
      inputs.set(file.path, file);
    } catch (error) {
      fail(`Cannot read enabled specialist skill '${id}': ${error.message}. Restore its local binding or disable the unused role.`);
    }
  }
  return [...inputs.values()].sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
}

function currentIdentity(root, change, metadata) {
  if (typeof change !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(change) || change === 'archive') {
    fail('Expected an active kebab-case change name.');
  }
  const configFile = localPath(root, CONFIG).full;
  const binding = readJson(configFile);
  const config = binding.prd;
  if (binding.version !== 1 || !config) fail('Invalid AimSpec project configuration.');
  if (!Array.isArray(config.documents) || !config.documents.length ||
      new Set(config.documents).size !== config.documents.length) fail('Choose existing PRDs first: aimspec configure --prd <project-relative-path>. Ask the owner if unclear.');
  const changeRoot = localPath(root, `openspec/changes/${change}`).full;
  if (!fs.statSync(changeRoot).isDirectory() || fs.lstatSync(changeRoot).isSymbolicLink()) fail('Change root must be a real directory.');
  const expectedChanges = fs.realpathSync(path.join(root, 'openspec/changes'));
  if (!fs.realpathSync(changeRoot).startsWith(expectedChanges + path.sep)) fail('Change leaves the changes root.');
  const receiptFile = path.join(changeRoot, RECEIPT);
  if (fs.existsSync(receiptFile)) plainReceipt(receiptFile);
  const changeInputs = changeFiles(root, changeRoot, receiptFile);
  const additionalInputs = metadata.inputs.map(name => snapshot(root, name));
  if (additionalInputs.some(file => file.path === path.relative(root, receiptFile))) fail('Review cannot bind itself as an input.');
  return {
    receiptFile,
    identity: {
      documents: config.documents.map(name => snapshot(root, name)),
      policy: [snapshot(root, CONFIG), snapshot(root, config.policy), ...changeFiles(root, localPath(root, 'openspec/extensions/aimspec').full, null), snapshot(root, fs.existsSync(path.join(root, 'openspec/config.yaml')) ? 'openspec/config.yaml' : 'openspec/config.yml')],
      changeInputs,
      additionalInputs,
      skillInputs: configuredSkillInputs(root, binding.specialists),
    },
  };
}

export function recordReview(root, change) {
  root = fs.realpathSync(root);
  // Check receipt containment before reading it, including an existing symlink.
  const name = `openspec/changes/${change}/${RECEIPT}`;
  if (typeof change !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(change) || change === 'archive') fail('Invalid active change name.');
  const recordPath = localPath(root, name).full;
  plainReceipt(recordPath);
  const metadata = reviewMetadata(readJson(recordPath));
  const current = currentIdentity(root, change, metadata);
  const record = {
    version: 2, change, ...metadata,
    reviewedAt: new Date().toISOString(),
    reviewSha256: hash(JSON.stringify(metadata)),
    ...current.identity,
  };
  fs.writeFileSync(current.receiptFile, JSON.stringify(record, null, 2) + '\n');
  return record;
}

export function checkReview(root, change) {
  root = fs.realpathSync(root);
  if (typeof change !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(change) || change === 'archive') fail('Invalid active change name.');
  const recordPath = localPath(root, `openspec/changes/${change}/${RECEIPT}`).full;
  plainReceipt(recordPath);
  const record = readJson(recordPath);
  const metadata = reviewMetadata(record);
  if (record.version === 1) fail('Review lacks configured skill identity; reassess and record again after updating AimSpec.');
  if (record.version !== 2 || record.change !== change || typeof record.reviewedAt !== 'string' ||
      !Number.isFinite(Date.parse(record.reviewedAt))) fail('Invalid review identity.');
  if (record.reviewSha256 !== hash(JSON.stringify(metadata))) fail('Review assessment changed; reconcile and record again.');
  const { identity } = currentIdentity(root, change, metadata);
  for (const key of Object.keys(identity)) {
    if (JSON.stringify(record[key]) !== JSON.stringify(identity[key])) {
      fail(`Stale PRD review (${key}); reconcile and record again.`);
    }
  }
  return record;
}

