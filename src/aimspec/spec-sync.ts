import { promises as fs } from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { reviewHelper } from './review.js';
import { findMainSpecStructureIssues } from '../core/parsers/spec-structure.js';
import { folderStyleNameProblem } from '../core/id.js';
import { buildUpdatedSpec, findSpecUpdates } from '../core/specs-apply.js';
import { Validator } from '../core/validation/validator.js';
import { VALIDATION_MESSAGES } from '../core/validation/constants.js';
import { extractRequirementsSection, normalizeRequirementName, foldRequirementName, parseDeltaSpec, parseScenarioBlocks, diffScenarioNames, type DeltaPlan } from '../core/parsers/requirement-blocks.js';
import { readRetireCapabilitiesMarker, METADATA_FILENAME } from '../utils/change-metadata.js';
import { hasAnyFileUnder } from '../utils/spec-discovery.js';
import { FileSystemUtils } from '../utils/file-system.js';
import { findNestedChangesIn, describeNestedChange } from '../utils/nested-change.js';

export interface SpecSyncIssue {
  code: string;
  message: string;
  capability?: string;
  fix: string;
}
export interface SpecSyncResult {
  change: string;
  status: 'synchronized' | 'pending' | 'invalid';
  capabilities: string[];
  issues: SpecSyncIssue[];
}
export class SpecSyncError extends Error {
  constructor(readonly result: SpecSyncResult) {
    super(result.issues.map(issue => issue.message).join(' '));
    this.name = 'SpecSyncError';
  }
}

/** Preflight before native discovery/validation can read a symlink's referent. */
async function assertSourceTree(root: string, directory: string): Promise<void> {
  FileSystemUtils.assertPathWithin(root, directory);
  let entries;
  try { entries = await fs.readdir(directory, { withFileTypes: true }); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return; throw error; }
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const file = path.join(directory, entry.name);
    FileSystemUtils.assertPathWithin(root, file);
    if (entry.isSymbolicLink()) {
      const stat = await fs.stat(file);
      // Native discovery skips linked directories. Refuse rather than report
      // their unexamined deltas as synchronized.
      if (!stat.isFile()) throw new Error(`Linked delta directory cannot be verified: ${file}`);
    } else if (entry.isDirectory()) await assertSourceTree(root, file);
  }
}

/** Terminal names handle native rename chains/cycles whose replay is not idempotent.
 * Parsing and block identity remain those of the native application engine.
 */
function terminalOperationsDelivered(plan: DeltaPlan, content: string | undefined): boolean {
  if (content !== undefined && findMainSpecStructureIssues(content).length > 0) return false;
  const blocks = content === undefined ? [] : extractRequirementsSection(content).bodyBlocks;
  const current = new Map(blocks.map(block => [normalizeRequirementName(block.name), block]));
  const expected = new Map<string, boolean>();
  for (const rename of plan.renamed) {
    expected.set(normalizeRequirementName(rename.from), false);
    expected.set(normalizeRequirementName(rename.to), true);
  }
  for (const removed of plan.removed) expected.set(normalizeRequirementName(removed), false);
  for (const block of [...plan.modified, ...plan.added]) expected.set(normalizeRequirementName(block.name), true);
  for (const [name, present] of expected) {
    if (current.has(name) !== present) return false;
    if (!present && [...current.keys()].some(key => !expected.get(key) && foldRequirementName(key) === foldRequirementName(name))) return false;
  }
  const normalizeRaw = (raw: string): string => raw.replace(/\r\n?/g, '\n').trim();
  return [...plan.modified, ...plan.added].every(block => {
    const actual = current.get(normalizeRequirementName(block.name));
    return actual !== undefined && normalizeRaw(actual.raw) === normalizeRaw(block.raw);
  });
}

/** Explain native ADDED collisions without changing native acceptance or parsing. */
function describeAddedCollision(capability: string, plan: DeltaPlan, content: string, error: string): string {
  const blocks = extractRequirementsSection(content).bodyBlocks;
  const normalize = (raw: string) => raw.replace(/\r\n?/g, '\n').trim();
  for (const expected of plan.added) {
    if (error !== `${capability} ADDED failed for header "### Requirement: ${expected.name}" - already exists`) continue;
    const actual = blocks.find(block => normalizeRequirementName(block.name) === normalizeRequirementName(expected.name));
    if (!actual) continue;
    const diff = diffScenarioNames(expected, actual);
    const remaining = parseScenarioBlocks(actual.raw);
    const changed: string[] = [];
    for (const scenario of parseScenarioBlocks(expected.raw)) {
      const index = remaining.findIndex(candidate => candidate.name === scenario.name);
      if (index < 0) continue;
      const [candidate] = remaining.splice(index, 1);
      if (normalize(candidate.raw) !== normalize(scenario.raw)) changed.push(scenario.name);
    }
    const names = (items: string[]) => items.map(name => JSON.stringify(name)).join(', ');
    const details = [
      ...(diff.missing.length ? [`missing declared scenario(s): ${names(diff.missing)}`] : []),
      ...(changed.length ? [`changed scenario body/bodies: ${names(changed)}`] : []),
      ...(diff.added.length ? [`additional accepted scenario(s): ${names(diff.added)}`] : []),
    ];
    return ` Accepted requirement "${expected.name}" differs from the declared ADDED block: ${details.join('; ') || 'requirement text or formatting differs'}. Compare the complete declared block with the accepted spec and reconcile the authorized behavior; do not discard scenarios to make the check pass.`;
  }
  return '';
}

export interface RenameBody {
  capability: string;
  from: string;
  to: string;
  sha256: string;
}

// Track the original source through chains. Explicit modifications supply
// their own complete expected blocks, and retired blocks have no destination.
function survivingRenames(plan: DeltaPlan) {
  const origins = new Map<string, string>();
  for (const rename of plan.renamed) {
    const from = normalizeRequirementName(rename.from);
    const to = normalizeRequirementName(rename.to);
    const origin = origins.get(from) ?? from;
    origins.delete(from);
    origins.set(to, origin);
  }
  for (const removed of plan.removed) origins.delete(normalizeRequirementName(removed));
  for (const block of plan.modified) origins.delete(normalizeRequirementName(block.name));
  return origins;
}

function bodyHashes(content: string) {
  return new Map(extractRequirementsSection(content).bodyBlocks.map(block => {
    const body = block.raw.replace(/\r\n?/g, '\n').trim().split('\n').slice(1).join('\n').trim();
    return [normalizeRequirementName(block.name), createHash('sha256').update(body).digest('hex')];
  }));
}

export async function captureRenameBodies(root: string, change: string): Promise<RenameBody[]> {
  if (folderStyleNameProblem(change, 'Change name') || change === 'archive') throw new Error('Select an active change.');
  root = await fs.realpath(root);
  const dir = path.join(root, 'openspec/changes', change);
  const specs = path.join(root, 'openspec/specs');
  FileSystemUtils.assertPathWithin(root, dir);
  FileSystemUtils.assertPathWithin(root, specs);
  await assertSourceTree(root, path.join(dir, 'specs'));
  const bodies: RenameBody[] = [];
  for (const update of await findSpecUpdates(dir, specs)) {
    if (!update.exists) continue;
    FileSystemUtils.assertPathWithin(root, update.source);
    FileSystemUtils.assertPathWithin(root, update.target);
    const plan = parseDeltaSpec(await fs.readFile(update.source, 'utf8'));
    if (!plan.renamed.length) continue;
    const hashes = bodyHashes(await fs.readFile(update.target, 'utf8'));
    for (const [to, from] of survivingRenames(plan)) {
      const sha256 = hashes.get(from);
      if (sha256) bodies.push({ capability: update.id, from, to, sha256 });
    }
  }
  return bodies;
}

/** Read-only native-semantic comparison, scoped to an explicitly resolved root. */
export async function checkSpecSync(root: string, change: string, captured: RenameBody[] = [], projectInputs: string[] = []): Promise<SpecSyncResult> {
  const result: SpecSyncResult = { change, status: 'synchronized', capabilities: [], issues: [] };
  const fix = 'Repair the declared native deltas and synchronize the selected root\'s main specs, then rerun aimspec sync check before archiving.';
  const issue = (code: string, message: string, capability?: string): void => {
    result.issues.push({ code, message, ...(capability ? { capability } : {}), fix });
  };
  try {
    const problem = folderStyleNameProblem(change, 'Change name');
    if (problem || change === 'archive') throw new Error(problem ?? 'Select an active change, not the archive directory.');
    root = await fs.realpath(root);
    const changes = path.join(root, 'openspec', 'changes');
    const changeDir = path.join(changes, change);
    const specs = path.join(root, 'openspec', 'specs');
    const sourceSpecs = path.join(changeDir, 'specs');
    for (const file of [changes, changeDir, specs, path.join(changeDir, METADATA_FILENAME)]) {
      FileSystemUtils.assertPathWithin(root, file);
    }
    const stat = await fs.lstat(changeDir);
    if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error('The active change must be a real directory.');
    const nested = await findNestedChangesIn(changes, change);
    if (nested) throw new Error(describeNestedChange(nested));
    await assertSourceTree(root, sourceSpecs);
    const marker = readRetireCapabilitiesMarker(changeDir);
    if (marker.invalidReason) throw new Error(`Invalid retirement metadata: ${marker.invalidReason}`);
    // No specs is the legitimate documentation-only case, without a PRD gate.
    if (!(await hasAnyFileUnder(sourceSpecs))) return result;
    const validator = new Validator();
    const report = await validator.validateChangeDeltaSpecs(changeDir);
    for (const error of report.issues.filter(item => item.level === 'ERROR')) {
      issue('sync_invalid_delta', `${error.path}: ${error.message}`);
    }
    if (result.issues.length) { result.status = 'invalid'; return result; }
    const updates = await findSpecUpdates(changeDir, specs);
    for (const update of updates) {
      FileSystemUtils.assertPathWithin(root, update.source);
      FileSystemUtils.assertPathWithin(root, update.target);
      result.capabilities.push(update.id);
      try {
        const plan = parseDeltaSpec(await fs.readFile(update.source, 'utf8'));
        if (plan.skippedHeaders.length > 0 || plan.orphanedRequirements.length > 0) {
          issue('sync_invalid_delta', `${update.id}: native parser found ignored requirement headers or requirement blocks outside delta sections; repair them before synchronization.`, update.id);
          result.status = 'invalid';
          continue;
        }
        // A self-rename is always rejected by the native engine: its FROM
        // already occupies TO. Terminal-name projection alone would erase this
        // invalid operation, including a self-rename followed by removal.
        const selfRename = plan.renamed.find(rename =>
          normalizeRequirementName(rename.from) === normalizeRequirementName(rename.to));
        if (selfRename) {
          throw new Error(`${update.id} RENAMED failed for header "### Requirement: ${selfRename.to}" - source and target are identical; native rename requires distinct headers.`);
        }
        if (plan.renamed.length > 0) {
          const content = update.exists ? await fs.readFile(update.target, 'utf8') : undefined;
          if ((!update.exists && !marker.declared) || !terminalOperationsDelivered(plan, content)) {
            issue('sync_pending_operations', `${update.id}: terminal rename/removal/content operations are not reflected in the main spec.`, update.id);
          }
          // Rename+remove can retire the capability. Native replay rejects a
          // missing RENAMED source even after its declared final removal.
          if (!update.exists || !terminalOperationsDelivered(plan, content)) continue;
          const surviving = survivingRenames(plan);
          if (surviving.size) {
            const validation = await validator.validateSpecContent(update.id, content!);
            if (!validation.valid) throw new Error('The renamed spec is invalid. Restore its requirements and scenarios.');
            const hashes = bodyHashes(content!);
            for (const [to, from] of surviving) {
              const matches = (entry: RenameBody) => entry.capability === update.id && entry.from === from && entry.to === to;
              let proof = captured.find(matches);
              if (!proof) {
                try {
                  proof = (await reviewHelper()).checkReview(root, change, projectInputs).renameBodies?.find(matches);
                } catch (error) {
                  throw new Error(`Cannot verify rename "${from}" to "${to}". Record review before syncing or supply a reviewed MODIFIED destination. ${(error as Error).message}`);
                }
              }
              if (!proof || hashes.get(to) !== proof.sha256) {
                throw new Error(`Unverified body for "${to}". Restore "${from}" from before sync and record review, or explicitly declare the new body and scenarios in MODIFIED.`);
              }
            }
          }
          // Native retirement checks below still apply to an existing file.
          if (!marker.declared || extractRequirementsSection(content!).bodyBlocks.length > 0) continue;
        }
        const built = await buildUpdatedSpec(update, change, { silent: true });
        const pending = Object.values(built.counts).reduce((sum, count) => sum + count, 0);
        if (!update.exists) {
          if (pending === 0 && !(marker.declared && plan.removed.length > 0)) {
            issue('sync_missing_main_spec', `${update.id}: main spec is missing; absence is not an authorized capability retirement.`, update.id);
            continue;
          }
        }
        if (pending > 0) {
          issue('sync_pending_operations', `${update.id}: unapplied operations (+${built.counts.added}, ~${built.counts.modified}, -${built.counts.removed}, renamed ${built.counts.renamed}).`, update.id);
          continue;
        }
        if (marker.declared && update.exists && built.noRequirementBlocks && built.unaccountedContent.length === 0) {
          const rebuiltReport = await validator.validateSpecContent(update.id, built.rebuilt);
          const errors = rebuiltReport.issues.filter(item => item.level === 'ERROR');
          if (errors.length > 0 && errors.every(error => error.message === VALIDATION_MESSAGES.SPEC_NO_REQUIREMENTS)) {
            issue('sync_retirement_pending', `${update.id}: retired capability's main spec still exists; finish the declared native retirement.`, update.id);
          }
        }
      } catch (error) {
        let message = error instanceof Error ? error.message : String(error);
        if (update.exists && message.includes(' ADDED failed for header ') && message.endsWith(' - already exists')) {
          // Diagnostic enrichment is best-effort; the native error still blocks closure.
          try {
            message += describeAddedCollision(update.id, parseDeltaSpec(await fs.readFile(update.source, 'utf8')),
              await fs.readFile(update.target, 'utf8'), message);
          } catch { /* Preserve the original failure when diagnostic inputs are unreadable. */ }
        }
        issue('sync_unverifiable_delta', `${update.id}: ${message}`, update.id);
        result.status = 'invalid';
      }
    }
  } catch (error) {
    issue('sync_invalid_input', error instanceof Error ? error.message : String(error));
    result.status = 'invalid';
  }
  if (result.issues.length && result.status !== 'invalid') result.status = 'pending';
  return result;
}

export async function assertSpecSync(root: string, change: string, captured: RenameBody[] = [], projectInputs: string[] = []): Promise<SpecSyncResult> {
  const result = await checkSpecSync(root, change, captured, projectInputs);
  if (result.status !== 'synchronized') throw new SpecSyncError(result);
  return result;
}
