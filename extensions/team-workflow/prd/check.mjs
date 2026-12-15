#!/usr/bin/env node
// Project extension: records review identity; never generates or edits PRD prose.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const CONFIG = 'openspec/aimspec.json';
const RECEIPT = 'prd-review.json';
const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const fail = message => { throw new Error(message); };

// Store portable paths even when Node discovers a file via Windows separators.
const portableName = (root, full) => path.relative(root, full).split(path.sep).join('/');

function localPath(root, name) {
  if (typeof name !== 'string' || !name || path.isAbsolute(name) || name.includes('\\')) {
    fail('Expected a non-empty repository-relative path.');
  }
  const full = path.resolve(root, name);
  if (!full.startsWith(root + path.sep)) fail(`Path leaves the repository: ${name}`);
  let real;
  try { real = fs.realpathSync(full); }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
    if (path.basename(full) === RECEIPT) fail('Missing ' + name + '. For an active change, reconcile the PRD, complete verification and run aimspec review record <change>. Archived receipts are historical.');
    fail('Missing review input ' + name + '. Restore it or correct the selected root and input paths before reviewing again.');
  }
  if (!real.startsWith(root + path.sep)) fail(`Symlink leaves the repository: ${name}`);
  return { full, name: portableName(root, full) };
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
  const verification = value.verification;
  if (verification !== undefined && (verification?.result !== 'passed' ||
      typeof verification.check !== 'string' || !verification.check.trim() ||
      typeof verification.evidence !== 'string' || !verification.evidence.trim())) {
    fail('Verification needs an executed check, result "passed" and supporting evidence. Leave failed or pending work open.');
  }
  return { outcome: value.outcome, rationale: value.rationale, sections: value.sections, inputs: value.inputs,
    ...(verification === undefined ? {} : { verification: {
      check: verification.check, result: verification.result, evidence: verification.evidence,
    } }),
    consistency: value.consistency, clarification: { status: clarification.status, summary: clarification.summary } };
}

function changeFiles(root, dir, receiptFile, result = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const full = path.join(dir, entry.name);
    if (entry.isSymbolicLink()) fail('Symlinks inside a change are not supported by this checker.');
    if (entry.isDirectory()) changeFiles(root, full, receiptFile, result);
    else if (entry.isFile() && full !== receiptFile) {
      result.push(snapshot(root, portableName(root, full)));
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

function currentIdentity(root, change, metadata, projectInputs) {
  if (typeof change !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(change) || change === 'archive') {
    fail('Expected an active kebab-case change name.');
  }
  const configFile = localPath(root, CONFIG).full;
  const binding = readJson(configFile);
  const config = binding.prd;
  if (binding.version !== 1 || !config) fail('Invalid AimSpec project configuration.');
  if (!Array.isArray(config.documents) || !config.documents.length ||
      new Set(config.documents).size !== config.documents.length) fail('Choose existing PRDs first: aimspec configure --prd <project-relative-path>. Ask the owner if unclear.');
  if (binding.strictArchive !== undefined && typeof binding.strictArchive !== 'boolean') fail('Set strictArchive to true or false.');
  if (binding.strictArchive && !metadata.verification) fail('Strict archive requires verification in prd-review.json. Record check, result "passed" and evidence after testing.');
  const changeRoot = localPath(root, `openspec/changes/${change}`).full;
  if (!fs.statSync(changeRoot).isDirectory() || fs.lstatSync(changeRoot).isSymbolicLink()) fail('Change root must be a real directory.');
  const expectedChanges = fs.realpathSync(path.join(root, 'openspec/changes'));
  if (!fs.realpathSync(changeRoot).startsWith(expectedChanges + path.sep)) fail('Change leaves the changes root.');
  const receiptFile = path.join(changeRoot, RECEIPT);
  if (fs.existsSync(receiptFile)) plainReceipt(receiptFile);
  const changeInputs = changeFiles(root, changeRoot, receiptFile);
  const additionalInputs = metadata.inputs.map(name => snapshot(root, name));
  if (additionalInputs.some(file => file.path === portableName(root, receiptFile))) fail('Review cannot bind itself as an input.');
  // Read only caller-selected live files. A store receipt never authorizes external reads.
  const live = projectInputs.map(name => snapshot(fs.realpathSync(process.cwd()), name));
  live.sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
  if (new Set(live.map(f => f.path)).size !== live.length) fail('Duplicate project input.');
  const policies = [snapshot(root, CONFIG), snapshot(root, config.policy),
    ...changeFiles(root, localPath(root, 'openspec/extensions/aimspec').full, null),
    snapshot(root, fs.existsSync(path.join(root, 'openspec/config.yaml')) ? 'openspec/config.yaml' : 'openspec/config.yml')];
  return {
    receiptFile,
    identity: {
      documents: config.documents.map(name => snapshot(root, name)),
      policy: [...new Map(policies.map(file => [file.path, file])).values()],
      ...(live.length ? { projectInputs: live } : {}),
      changeInputs,
      additionalInputs,
      skillInputs: configuredSkillInputs(root, binding.specialists),
    },
  };
}

function reviewDigest(metadata, renameBodies, live) {
  return hash(JSON.stringify({ ...metadata, ...(renameBodies ? { renameBodies } : {}), ...(live ? { projectInputs: live } : {}) }));
}

export function recordReview(root, change, projectInputs = [], renameBodies = []) {
  root = fs.realpathSync(root);
  // Check receipt containment before reading it, including an existing symlink.
  const name = `openspec/changes/${change}/${RECEIPT}`;
  if (typeof change !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(change) || change === 'archive') fail('Invalid active change name.');
  const recordPath = localPath(root, name).full;
  plainReceipt(recordPath);
  const metadata = reviewMetadata(readJson(recordPath));
  const current = currentIdentity(root, change, metadata, projectInputs);
  const record = {
    version: 2, change, ...metadata,
    reviewedAt: new Date().toISOString(),
    ...(renameBodies.length ? { renameBodies } : {}),
    reviewSha256: reviewDigest(metadata, renameBodies.length ? renameBodies : undefined, current.identity.projectInputs),
    ...current.identity,
  };
  fs.writeFileSync(current.receiptFile, JSON.stringify(record, null, 2) + '\n');
  return record;
}

export function checkReview(root, change, projectInputs = []) {
  root = fs.realpathSync(root);
  if (typeof change !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(change) || change === 'archive') fail('Invalid active change name.');
  const recordPath = localPath(root, `openspec/changes/${change}/${RECEIPT}`).full;
  plainReceipt(recordPath);
  const record = readJson(recordPath);
  const metadata = reviewMetadata(record);
  if (record.version === 1) fail('Review lacks configured skill identity; reassess and record again after updating AimSpec.');
  if (record.version !== 2 || record.change !== change || typeof record.reviewedAt !== 'string' ||
      !Number.isFinite(Date.parse(record.reviewedAt))) fail('Invalid review identity.');
  if (record.reviewSha256 !== reviewDigest(metadata, record.renameBodies, record.projectInputs)) fail('Review assessment changed; reconcile and record again.');
  if (record.projectInputs && !projectInputs.length) fail('Repeat --project-input with the reviewed files from the original code directory and preserve --store.');
  const { identity } = currentIdentity(root, change, metadata, projectInputs);
  for (const key of Object.keys(identity)) {
    if (JSON.stringify(record[key]) !== JSON.stringify(identity[key])) {
      const oldFiles = new Map((Array.isArray(record[key]) ? record[key] : []).map(f => [f.path, f.sha256]));
      const changed = identity[key].filter(f => oldFiles.get(f.path) !== f.sha256).map(f => f.path);
      const removed = [...oldFiles.keys()].filter(name => !identity[key].some(f => f.path === name));
      const detail = [...changed, ...removed].slice(0, 3).join(', ') || 'recorded file list';
      fail('Stale PRD review (' + key + '): ' + detail + '. Reassess the change and run aimspec review record ' + change + ' again.');
    }
  }
  return record;
}

