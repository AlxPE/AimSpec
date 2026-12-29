import fs from 'node:fs';
import path from 'node:path';
import { BINDING, readAimSpecConfig } from './configuration.js';
import { getTaskProgressDetailForChange } from '../utils/task-progress.js';

// Only execute the checker shipped with the CLI.
const helper = new URL('../../extensions/team-workflow/prd/check.mjs', import.meta.url).href;
export const reviewHelper = () => import(helper);

interface ReviewOptions {
  store?: string;
  projectInput?: string[];
}

export function projectFiles(options: ReviewOptions): string[] {
  if (options.projectInput?.length && !options.store) {
    throw new Error('Use --project-input with an explicit --store. For a local PRD, list project files in inputs.');
  }
  return options.projectInput ?? [];
}

export async function archiveReview(root: string, change: string, options: ReviewOptions) {
  const inputs = projectFiles(options);
  const binding = fs.lstatSync(path.join(root, BINDING), { throwIfNoEntry: false });
  if (!binding && !fs.existsSync(path.join(root, 'openspec/extensions/aimspec/manifest.json')) && !inputs.length) return;
  if (binding?.isSymbolicLink()) throw new Error('Restore the regular openspec/aimspec.json binding.');
  const strict = readAimSpecConfig(root).strictArchive === true;
  if (!strict && !inputs.length && !fs.lstatSync(path.join(root, 'openspec/changes', change, 'prd-review.json'), { throwIfNoEntry: false })) return;
  if (strict) {
    const tasks = await getTaskProgressDetailForChange(path.join(root, 'openspec/changes'), change, root);
    if (tasks.unreadable.length || !tasks.total || tasks.completed !== tasks.total) {
      throw new Error(`Strict archive needs readable completed tasks (${tasks.completed}/${tasks.total}). Finish the tracked checklist before recording review.`);
    }
  }
  return (await reviewHelper()).checkReview(root, change, inputs);
}
