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
Check strictArchive in openspec/aimspec.json. Strict closure requires a nonempty, fully completed tracked task checklist and current PRD review including passing verification. A recorded review proves content identity; recording alone does not establish task completion or authorize archive. User confirmation cannot waive strict blockers. Standard task-warning confirmation applies only when strictArchive is false or absent. Record review before merging renames. Preserve any --project-input selection alongside --store on review, sync check and archive. Stop on a failed review.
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
    text = replaceStep(text, '3. **Check task completion status**', '4. **Assess delta spec sync state**',
      `3. **Check task completion status**

   Read strictArchive from openspec/aimspec.json in the selected root. Strict mode is enabled only when it is true; false or absent preserves standard mode.
   Run aimspec list --json with the same selected-root flags. Require exactly one entry for the selected change and nonnegative integer totalTasks and completedTasks with completedTasks <= totalTasks. These counts cover the schema's tracked task paths and globs; only x/X checkboxes are complete. Do not infer completion from artifact status or a missing top-level tasks.md. Stop on missing, duplicate, unreadable or invalid results.

   **Strict mode:** If totalTasks is zero or completedTasks differs from totalTasks, stop before sync, review recording or archive. Keep the change active and finish a nonempty tracked checklist. Do not offer a confirmation override.
   **Standard mode only:** If tasks remain incomplete, show the count and ask whether to proceed; continue only after confirmation. A zero-task change may proceed without a task warning. Spec synchronization remains mandatory in both modes.

`);
    text = text.replace("Don't block archive on warnings - just inform and confirm", 'Only in standard mode may task warnings be confirmed; strict task or review blockers keep the change active');
    text = replaceStep(text, '6. **Display summary**', '**Guardrails**',
      '6. **Display summary**\n\nReport the selected change, schema, actual CLI archive path, synchronized or no-delta status, and any artifact warnings or standard-mode task warnings. Strict task blockers cannot be archived. Only report success after the guarded command succeeds. An unapplied delta means the change stays active.\n\n');
    return safety + replaceStep(text, '5. **Perform the archive**', '6. **Display summary**',
      '5. **Perform the guarded archive**\n\n' + command);
  }
  text = text
    .replace('Do not verify delta specs in `excludedDeltas`; they are intentionally left unsynced.', 'Excluded deltas may remain unsynced, but their changes must remain active unless every declared delta passes the guarded synchronization check.')
    .replace('This is distinct from skipping the archive.', 'Keep the affected change active when a declared delta is still unapplied.')
    .replace('1 delta spec sync skipped (add-jwt, identity/user-auth: implementation not found)', '1 change kept active (add-jwt, identity/user-auth: implementation not found)')
    .replace('Report every excluded delta as `sync skipped` without treating the archive itself as skipped', 'Report every excluded delta and keep its change active unless all declared operations are synchronized');
  text = text.replace('If `totalTasks` is zero, note as "No tasks"', 'If `totalTasks` is zero, note as "No tasks". In strict mode, zero or incomplete tracked tasks are strict-task blockers: keep those changes active and exclude them from every archive option; confirmation cannot override them. A review record alone is not task-completion evidence.');
  text = replaceStep(text, '7. **Confirm batch operation**', '   Before step 8 writes the first main spec or moves any change, fetch every',
    `7. **Confirm the eligible batch**

   Read strictArchive in the selected root. If true, exclude every change with zero or incomplete tracked tasks before offering archive choices. Show these changes as pending with their task counts; they stay active regardless of user confirmation. If no eligible change remains, stop without syncing or archiving.
   Ask once whether to archive all eligible changes, only eligible ready changes, or cancel. In standard mode only (strictArchive false or absent), task warnings may be confirmed; explain any incomplete tasks before confirmation. Archive-target collisions remain Blocked and are never eligible.
   On cancel, stop without archive. An all-eligible choice never includes strict-task blockers or collision-blocked changes. A ready-only choice additionally skips incomplete standard-mode changes. Report every excluded change and its actual reason. Re-derive conflict resolutions using only the included changes; never sync an excluded change. Ask again if the response is unclear.

`);
  return safety + replaceStep(text, '   c. **Perform the archive**:', '   d. **Track outcome**',
    '   c. **Perform the guarded archive for this change**:\n\n' + command);
}
