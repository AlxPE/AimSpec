/** Route only generated AimSpec archive integrations through the enforced CLI. */
const ARCHIVE_WORKFLOWS = new Map([
  ['openspec-archive-change', 'single'], ['archive', 'single'],
  ['openspec-bulk-archive-change', 'bulk'], ['bulk-archive', 'bulk'],
]);

function replaceStep(text: string, start: string, end: string, replacement: string): string {
  const first = text.indexOf(start);
  const last = text.indexOf(end, first + start.length);
  if (first < 0 || last < 0 || text.indexOf(start, first + start.length) >= 0) {
    throw new Error('AimSpec archive template changed; review the guarded archive integration before generating it.');
  }
  return text.slice(0, first) + replacement + text.slice(last);
}

export function aimSpecArchiveInstructions(text: string, workflow: string): string {
  if (process.env.AIMSPEC_MODE !== '1') return text;
  const kind = ARCHIVE_WORKFLOWS.get(workflow);
  if (!kind) return text;
  const safety = `**AimSpec archive safety**
Check strictArchive in openspec/aimspec.json. Strict closure requires completed tasks and current PRD review including passing verification. Record review before merging renames. Preserve any --project-input selection alongside --store on review, sync check and archive. Stop on a failed review.
Declared native deltas must be reflected in accepted specs before completion. Skipping a merge or excluding an unapplied delta does not waive this requirement. Keep an unsynchronized change active and resolve its authorized scope; do not mark it archived. Sync and archive each change before applying the next overlapping change.
Run dependent steps separately or fail fast, inspect each exit/result, and stop after any failed sync. File names and structural/PRD identity checks are not evidence that a merge succeeded.

`;
  const command = `Run the read-only check, preserving the selected --store flag:

\`\`\`sh
aimspec sync check "<change-name>" --json
\`\`\`

If it fails, stop with the change active. Correct the sync or use normal \`aimspec archive\` without --skip-specs to let the native engine apply it. Do not replace a failed check with a raw filesystem move.
After a passing check, finish via the guarded CLI, preserving --store:

\`\`\`sh
aimspec archive "<change-name>" --yes --skip-specs --json
\`\`\`

Require exit 0, valid JSON and a non-null archive result. Report its returned path/name, not an earlier predicted date; the CLI rechecks collisions and names the actual destination. --skip-specs skips merging, never verification. --yes and --no-validate do not disable synchronization. An error leaves the change pending; never continue with a move or report success. Arbitrary manual filesystem moves are outside CLI enforcement.
After successful archive, handle the previously loaded lifecycle.completed actions once, following lifecycle.handling.

`;
  if (kind === 'single') {
    text = text
      .replace('"Archive without syncing" or "Archive now" — skip sync and continue through the checks below', '"Archive now" — only if all declared operations are already synchronized, skip merging and continue through the guarded checks below')
      .replace('If syncing was not selected, skip sync and its verification and proceed to step 5.', 'If merging was not selected, proceed to the mandatory read-only check and guarded archive in step 5.')
      .replace('explain why and offer only "Archive without syncing", "Cancel"', 'explain why, keep the change active, and offer correction or cancellation')
      .replace('"Sync now (recommended)", "Archive without syncing", "Cancel"', '"Sync now (recommended)", "Cancel"')
      .replace('the archive path derived from `planningHome.changesDir`/<target-name>/', 'the actual path returned by the guarded archive CLI');
    text = replaceStep(text, '6. **Display summary**', '**Guardrails**',
      '6. **Display summary**\n\nReport the selected change, schema, actual CLI archive path, synchronized or no-delta status, and any incomplete-artifact/task warnings. Only report success after the guarded command succeeds. An unapplied delta means the change stays active.\n\n');
    return safety + replaceStep(text, '5. **Perform the archive**', '6. **Display summary**',
      '5. **Perform the guarded archive**\n\n' + command);
  }
  text = text
    .replace('Do not verify delta specs in `excludedDeltas`; they are intentionally left unsynced.', 'Excluded deltas may remain unsynced, but their changes must remain active unless every declared delta passes the guarded synchronization check.')
    .replace('This is distinct from skipping the archive.', 'Keep the affected change active when a declared delta is still unapplied.')
    .replace('1 delta spec sync skipped (add-jwt, identity/user-auth: implementation not found)', '1 change kept active (add-jwt, identity/user-auth: implementation not found)')
    .replace('Report every excluded delta as `sync skipped` without treating the archive itself as skipped', 'Report every excluded delta and keep its change active unless all declared operations are synchronized');
  return safety + replaceStep(text, '   c. **Perform the archive**:', '   d. **Track outcome**',
    '   c. **Perform the guarded archive for this change**:\n\n' + command);
}
