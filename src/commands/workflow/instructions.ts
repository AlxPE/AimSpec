/**
 * Instructions Command
 *
 * Generates enriched instructions for creating artifacts or applying tasks.
 * Includes both artifact instructions and apply instructions.
 */

import { aimSpecReferences, workflowExecutable } from '../../aimspec/references.js';
import type { Ora } from 'ora';
import path from 'path';
import * as fs from 'fs';
import {
  loadChangeContext,
  generateInstructions,
  getPackageSchemasDir,
  loadSchemaFromDir,
  resolveArtifactOutputs,
  type ArtifactInstructions,
} from '../../core/artifact-graph/index.js';
import { isSpecsArtifactPath } from '../../core/artifact-graph/outputs.js';
import { findUnreadDeltaFiles } from '../../utils/spec-discovery.js';
import {
  getChangeDir,
  resolveCurrentPlanningHomeSync,
  type PlanningHome,
} from '../../core/planning-home.js';
import {
  resolveRootForCommand,
  withStoreFlag,
  toPlanningHome,
  toRootOutput,
  type ResolvedOpenSpecRoot,
} from '../../core/root-selection.js';
import {
  assembleReferenceIndex,
  escapeEnvelopeAttribute,
  escapeEnvelopeTags,
  renderReferencedStoresBlock,
  renderReferencedStoresSection,
  sanitizeInline,
  type ReferenceIndexEntry,
} from '../../core/references.js';
import { readRegistrySnapshot } from '../../core/store/registry.js';
import { loadOperationLifecycle, type OperationLifecycleFields } from '../../core/lifecycle.js';
import {
  loadOperationInputs,
  readProjectConfig,
  type ProjectConfig,
} from '../../core/project-config.js';
import {
  choosePresetForNewChange,
  printJson,
  printText,
  statusFromError,
  validateChangeExists,
  validateSchemaExists,
  type TaskItem,
  type ApplyInstructions,
  type ArchiveInstructions,
  type CreateInstructions,
} from './shared.js';
import { parseLocatedTaskLines, type ParsedTask } from '../../utils/task-progress.js';
import { loadChangePreset, METADATA_FILENAME } from '../../utils/change-metadata.js';
import type { Preset } from '../../core/presets/preset.js';
import { combineSettings } from '../../core/presets/settings.js';

// -----------------------------------------------------------------------------
// Types
// -----------------------------------------------------------------------------

export interface InstructionsOptions {
  change?: string;
  schema?: string;
  preset?: string;
  store?: string;
  storePath?: string;
  json?: boolean;
}

export interface ApplyInstructionsOptions {
  change?: string;
  schema?: string;
  store?: string;
  storePath?: string;
  json?: boolean;
}

export type ArchiveInstructionsOptions = ApplyInstructionsOptions;

// -----------------------------------------------------------------------------
// Artifact Instructions Command
// -----------------------------------------------------------------------------

/**
 * Reads the resolved root's config once, assembles the referenced-store
 * index when references are declared, and resolves the config path for
 * fix text. Shared by both instruction surfaces.
 */
async function loadRootConfigContext(root: ResolvedOpenSpecRoot): Promise<{
  projectConfig: ProjectConfig | null;
  references: ReferenceIndexEntry[] | undefined;
}> {
  // readProjectConfig never throws: missing/unparseable configs are null.
  const projectConfig = readProjectConfig(root.path);

  // One registry read serves every relationship consumer in this
  // output so it never carries a torn snapshot.
  const snapshot = await readRegistrySnapshot();
  const registryEntries = snapshot.entries;

  const declared = projectConfig?.references ?? [];
  const index =
    declared.length > 0
      ? await assembleReferenceIndex({ references: declared, resolvedRoot: root, registryEntries })
      : [];

  // Omitted, not empty: an index emptied by self-reference omission must
  // look identical to an undeclared one in JSON.
  return {
    projectConfig,
    references: index.length > 0 ? index : undefined,
  };
}

export async function instructionsCommand(
  artifactId: string | undefined,
  options: InstructionsOptions
): Promise<void> {
  // Resolve (and banner) before the spinner starts so stderr stays readable.
  const root = await resolveRootForCommand(options, { json: options.json });
  if (!root) {
    return;
  }

  let spinner: Ora | undefined;
  if (!options.json) {
    const { default: ora } = await import('ora');
    spinner = ora('Generating instructions...').start();
  }

  try {
    const planningHome = toPlanningHome(root);
    const projectRoot = root.path;
    const changeName = await validateChangeExists(
      options.change,
      projectRoot,
      root.changesDir,
      { newChangeHint: withStoreFlag(root, `${workflowExecutable()} new change <name>`) }
    );

    // Validate schema if explicitly provided
    if (options.schema) {
      validateSchemaExists(options.schema, projectRoot);
    }

    const { projectConfig, references } = await loadRootConfigContext(root);

    // loadChangeContext will auto-detect schema from metadata if not provided
    const context = loadChangeContext(projectRoot, changeName, options.schema, {
      changeDir: getChangeDir(planningHome, changeName),
      planningHome,
      projectConfig,
    });

    if (!artifactId) {
      spinner?.stop();
      const validIds = context.graph.getAllArtifacts().map((a) => a.id);
      throw new Error(
        `Missing required argument <artifact>. Valid artifacts:\n  ${validIds.join('\n  ')}`
      );
    }

    const artifact = context.graph.getArtifact(artifactId);

    if (!artifact) {
      spinner?.stop();
      const validIds = context.graph.getAllArtifacts().map((a) => a.id);
      throw new Error(
        `Artifact '${artifactId}' not found in schema '${context.schemaName}'. Valid artifacts:\n  ${validIds.join('\n  ')}`
      );
    }

    const instructions = generateInstructions(context, artifactId, projectRoot, {
      projectConfig,
      references,
    });
    if (usesBundledSchema(context.schemaDir)) {
      instructions.description = aimSpecReferences(instructions.description);
      if (instructions.instruction !== undefined) {
        instructions.instruction = aimSpecReferences(instructions.instruction);
      }
      instructions.template = aimSpecReferences(instructions.template);
      for (const dependency of instructions.dependencies) {
        dependency.description = aimSpecReferences(dependency.description);
      }
    }
    const isBlocked = instructions.dependencies.some((d) => !d.done);

    spinner?.stop();

    if (options.json) {
      printJson({ ...instructions, root: toRootOutput(root) });
      return;
    }

    printInstructionsText(instructions, isBlocked);
  } catch (error) {
    spinner?.stop();
    throw error;
  }
}

function usesBundledSchema(schemaDir: string): boolean {
  return process.env.AIMSPEC_MODE === '1' &&
    path.dirname(path.resolve(schemaDir)) === path.resolve(getPackageSchemasDir());
}

export function printInstructionsText(instructions: ArtifactInstructions, isBlocked: boolean): void {
  const {
    artifactId,
    changeName,
    schemaName,
    changeDir,
    resolvedOutputPath,
    description,
    instruction,
    context,
    rules,
    template,
    dependencies,
    unlocks,
  } = instructions;

  // Opening tag. The change name is a directory name read from disk, and the
  // read path rejects only separators and NUL - a quote in it would otherwise
  // close the attribute and forge siblings on this tag.
  printText(
    `<artifact id="${escapeEnvelopeAttribute(artifactId)}"` +
      ` change="${escapeEnvelopeAttribute(changeName)}"` +
      ` schema="${escapeEnvelopeAttribute(schemaName)}">`
  );
  printText();
  printPresetLine(instructions);

  if (instructions.warnings) {
    for (const warning of instructions.warnings) {
      printText('<warning>');
      printText(escapeEnvelopeTags(warning));
      printText('</warning>');
      printText();
    }
  }

  // Artifacts skipped via skip_specs get no creation directive: emitting the
  // task/template anyway would prompt an agent to write spec files that
  // validate then rejects as conflicting with the marker.
  if (instructions.skipped) {
    printText('<warning>');
    printText(instructions.warning ?? 'This artifact is skipped (skip_specs is set in .openspec.yaml).');
    printText('</warning>');
    printText();
    printText('</artifact>');
    return;
  }

  // Warning for blocked artifacts
  if (isBlocked) {
    const missing = dependencies.filter((d) => !d.done).map((d) => d.id);
    printText('<warning>');
    printText('This artifact has unmet dependencies. Complete them first or proceed with caution.');
    printText(`Missing: ${missing.join(', ')}`);
    printText('</warning>');
    printText();
  }

  // Task directive
  printText('<task>');
  printText(
    `Create the ${escapeEnvelopeTags(artifactId)} artifact for change "${escapeEnvelopeTags(changeName)}".`
  );
  printText(escapeEnvelopeTags(description));
  printText('</task>');
  printText();

  // Project context (AI constraint - do not include in output)
  if (context) {
    printText('<project_context>');
    printText('<!-- This is background information for you. Do NOT include this in your output. -->');
    printText(escapeEnvelopeTags(context));
    printText('</project_context>');
    printText();
  }

  // Referenced-store index (read-only upstream context)
  if (instructions.references && instructions.references.length > 0) {
    printText(renderReferencedStoresBlock(instructions.references));
    printText();
  }

  // Rules (AI constraint - do not include in output)
  if (rules && rules.length > 0) {
    printText('<rules>');
    printText('<!-- These are constraints for you to follow. Do NOT include this in your output. -->');
    for (const rule of rules) {
      // Flattened so a newline cannot forge a sibling bullet, but never
      // truncated: these are instructions an agent has to follow in full.
      printText(`- ${escapeEnvelopeTags(sanitizeInline(rule, Infinity))}`);
    }
    printText('</rules>');
    printText();
  }

  // Dependencies (files to read for context)
  if (dependencies.length > 0) {
    printText('<dependencies>');
    printText('Read the current contents of these files before creating this artifact (re-read them from disk even if you saw them earlier - they may have been edited):');
    printText();
    for (const dep of dependencies) {
      // A dependency satisfied via skip_specs has no files by design: telling
      // the agent to read them (or calling them "done") would send it hunting
      // for spec files that must not exist.
      if (dep.skipped) {
        printText(`<dependency id="${dep.id}" status="skipped">`);
        printText(`  <description>Skipped: the change declares skip_specs, so this artifact has no files to read.</description>`);
        printText('</dependency>');
        continue;
      }
      const status = dep.done ? 'done' : 'missing';
      const fullPath = path.join(changeDir, dep.path);
      printText(`<dependency id="${dep.id}" status="${status}">`);
      printText(`  <path>${fullPath}</path>`);
      printText(`  <description>${escapeEnvelopeTags(dep.description)}</description>`);
      printText('</dependency>');
    }
    printText('</dependencies>');
    printText();
  }

  // Output location
  printText('<output>');
  printText(`Write to: ${resolvedOutputPath}`);
  printText('</output>');
  printText();

  // Instruction (guidance)
  if (instruction) {
    printText('<instruction>');
    printText(escapeEnvelopeTags(instruction.trim()));
    printText('</instruction>');
    printText();
  }

  // Template
  printText('<template>');
  printText('<!-- Use this as the structure for your output file. Fill in the sections. -->');
  // Copied verbatim into the artifact file, so its `<!-- ... -->` comments and
  // `<placeholder>` markers must survive - only the envelope's own closing
  // tags are neutralized.
  printText(escapeEnvelopeTags(template.trim()));
  printText('</template>');
  printText();

  // Success criteria placeholder
  printText('<success_criteria>');
  printText('<!-- To be defined in schema validation rules -->');
  printText('</success_criteria>');
  printText();

  // Unlocks
  if (unlocks.length > 0) {
    printText('<unlocks>');
    printText(`Completing this artifact enables: ${unlocks.join(', ')}`);
    printText('</unlocks>');
    printText();
  }

  // Closing tag
  printText('</artifact>');
}

// -----------------------------------------------------------------------------
// Apply Instructions Command
// -----------------------------------------------------------------------------

interface LocatedTask extends ParsedTask {
  sourcePath: string;
  line: number;
}

/** Adds one-based source locations to parsed tasks without changing task parsing. */
function parseLocatedTasks(content: string, sourcePath: string): LocatedTask[] {
  return parseLocatedTaskLines(content).map((task) => ({ ...task, sourcePath }));
}

/**
 * Turns parsed task lines into the listed task items.
 *
 * A checkbox with no text after it is left out of the list: this is work for an
 * agent to act on and tick off, and a bare `- [ ]` gives it nothing to match.
 * It still counts toward progress, which is taken from every parsed line, so
 * this list can be shorter than the totals beside it but never disagrees with
 * `openspec list` or archive about how much work is left. An empty list is also
 * what puts apply in its "nothing to work on" state, so a file of nothing but
 * text-less checkboxes asks to be rewritten instead of being called done.
 */
function toTaskItems(parsed: LocatedTask[]): TaskItem[] {
  const tasks: TaskItem[] = [];

  for (const task of parsed) {
    if (task.description.length === 0) continue;
    tasks.push({
      id: `${tasks.length + 1}`,
      description: task.description,
      done: task.done,
      sourcePath: task.sourcePath,
      line: task.line,
    });
  }

  return tasks;
}

/**
 * The command that builds one artifact.
 *
 * Every earlier remedy here named the `openspec-continue-change` skill, which
 * the `core` profile never installs - the advice was a dead end for the default
 * install. The CLI verb exists on every profile and is what the skill runs.
 */
function describeArtifactRemedy(
  changeName: string,
  artifactId?: string,
  options: { many?: boolean } = {}
): string {
  const target = artifactId ?? '<artifact>';
  const verb = options.many ? 'Create each with' : 'Create it with';
  return (
    `${verb} \`${workflowExecutable()} instructions ${target} --change ${changeName}\`` +
    ` (\`${workflowExecutable()} status --change ${changeName}\` shows what is left).`
  );
}

/**
 * Finds the artifact a schema path is generated by, so a remedy can name it.
 */
function findArtifactIdFor(
  schema: { artifacts: { id: string; generates: string }[] },
  generates: string
): string | undefined {
  return schema.artifacts.find((artifact) => artifact.generates === generates)?.id;
}

/**
 * Everything still to build before apply can run, in build order.
 *
 * Apply blocks on the schema's `apply.requires` alone, so its own list stops at
 * the first hop: a change with only a proposal is told "Missing artifacts:
 * tasks" while the specs `tasks` depends on are missing too. An agent that
 * takes that literally writes the tracking file straight from the proposal and
 * skips the artifacts in between - the failure reported in #834 and #869.
 * Walking `requires` names the whole chain, the same set and order
 * `openspec status` already prints, without changing what apply blocks on.
 */
function collectMissingPrerequisites(input: {
  requiredArtifactIds: string[];
  schema: { artifacts: { id: string; requires: string[] }[] };
  buildOrder: string[];
  completed: Set<string>;
}): string[] {
  const { requiredArtifactIds, schema, buildOrder, completed } = input;
  const byId = new Map(schema.artifacts.map((artifact) => [artifact.id, artifact]));
  const missing = new Set<string>();
  const queue = [...requiredArtifactIds];
  const seen = new Set<string>(queue);

  while (queue.length > 0) {
    const id = queue.shift() as string;
    const artifact = byId.get(id);
    if (!artifact) continue;
    if (!completed.has(id)) missing.add(id);
    for (const dependency of artifact.requires) {
      if (seen.has(dependency)) continue;
      seen.add(dependency);
      queue.push(dependency);
    }
  }

  const order = new Map(buildOrder.map((id, index) => [id, index]));
  return [...missing].sort(
    (a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0)
  );
}

/**
 * Warnings apply reports alongside its instruction.
 *
 * Apply gates on the schema's `apply.requires` only, so a change whose tasks
 * file was written ahead of its specs reads as ready even though no delta spec
 * exists - the state `openspec validate` rejects. Blocking here would be a
 * policy change; naming the gap is not, and it is what keeps apply from being
 * the one surface that green-lights a change every other surface flags.
 *
 * Only reported once apply is past its own gate: for a change that has not
 * reached tasks yet, the missing specs are the next step rather than a warning.
 * Schemas that declare no spec-producing artifact carry `skip_specs` from
 * creation, so this never fires on them.
 *
 * A delta file the merge path never reads (specs/<capability>.md, a note
 * beside spec.md) still satisfies the specs glob, so it reads as written here
 * while validate rejects it and archive would drop it. Each one is named.
 */
async function collectApplyWarnings(input: {
  state: ApplyInstructions['state'];
  schema: { artifacts: { id: string; generates: string }[] };
  changeDir: string;
  changeName: string;
  skippedArtifacts?: Set<string>;
}): Promise<string[]> {
  const { state, schema, changeDir, changeName, skippedArtifacts } = input;
  if (state === 'blocked') return [];

  const specArtifacts = schema.artifacts.filter((artifact) =>
    isSpecsArtifactPath(artifact.generates)
  );
  if (specArtifacts.length === 0) return [];
  if (specArtifacts.some((artifact) => skippedArtifacts?.has(artifact.id))) return [];
  const warnings = (await findUnreadDeltaFiles(path.join(changeDir, 'specs'))).map(
    (file) =>
      `specs/${file.path} is not a capability's spec.md, so \`${workflowExecutable()} validate ${changeName}\` rejects it and archive never merges it. ` +
      `Move its requirements into specs/${file.expected}.`
  );
  const hasDeltas = specArtifacts.some(
    (artifact) => resolveArtifactOutputs(changeDir, artifact.generates).length > 0
  );
  if (hasDeltas) return warnings;

  const metadataPath = path.join(changeDir, METADATA_FILENAME);
  // The command names the artifact this schema actually declares, never the
  // literal `specs`. A schema whose spec-producing artifact is `contracts` was
  // told to run `openspec instructions specs`, an artifact it does not have,
  // so the warning dead-ended at the exact step meant to resolve it. With more
  // than one such artifact there is no single right answer, so the id becomes
  // a placeholder rather than a guess.
  const specTarget = specArtifacts.length === 1 ? specArtifacts[0].id : '<artifact-id>';
  return [
    ...warnings,
    `This change has no delta specs and does not declare \`skip_specs: true\`, so \`${workflowExecutable()} validate ${changeName}\` fails on it. ` +
      `Write the delta specs before implementing (\`${workflowExecutable()} instructions ${specTarget} --change ${changeName}\`), ` +
      `or add \`skip_specs: true\` to ${metadataPath} if this change really changes no specified behavior.`,
  ];
}

export interface GenerateApplyInstructionsOptions {
  planningHome?: PlanningHome;
  references?: ReferenceIndexEntry[];
  projectConfig?: ProjectConfig | null;
}

/**
 * Generates apply instructions for implementing tasks from a change.
 * Schema-aware: reads apply phase configuration from schema to determine
 * required artifacts, tracking file, and instruction.
 */
export async function generateApplyInstructions(
  projectRoot: string,
  changeName: string,
  schemaName?: string,
  options: GenerateApplyInstructionsOptions = {}
): Promise<ApplyInstructions> {
  const planningHome =
    options.planningHome ?? resolveCurrentPlanningHomeSync({ startPath: projectRoot });
  const references = options.references;
  // loadChangeContext will auto-detect schema from metadata if not provided
  const context = loadChangeContext(projectRoot, changeName, schemaName, {
    changeDir: getChangeDir(planningHome, changeName),
    planningHome,
    projectConfig: options.projectConfig,
  });
  const changeDir = context.changeDir;

  // Get the full schema to access the apply phase configuration
  const schema = loadSchemaFromDir(context.schemaDir);
  const applyConfig = schema.apply;

  // Determine required artifacts and tracking file from schema
  // Fallback: if no apply block, require all artifacts
  const requiredArtifactIds = applyConfig?.requires ?? schema.artifacts.map((a) => a.id);
  const tracksFile = applyConfig?.tracks ?? null;
  const schemaInstruction = applyConfig?.instruction;
  const applyInstruction = schemaInstruction && usesBundledSchema(context.schemaDir)
    ? aimSpecReferences(schemaInstruction)
    : schemaInstruction;
  const operationInputs = loadOperationInputs(
    combineSettings(context.preset, options.projectConfig ?? null),
    'apply'
  );

  // Check which required artifacts are missing. Artifacts the change skips
  // via skip_specs count as present - their files must not exist, and
  // status already reports them complete, so apply cannot block on them.
  const missingArtifacts: string[] = [];
  for (const artifactId of requiredArtifactIds) {
    if (context.skippedArtifacts?.has(artifactId)) {
      continue;
    }
    const artifact = schema.artifacts.find((a) => a.id === artifactId);
    if (artifact && resolveArtifactOutputs(changeDir, artifact.generates).length === 0) {
      missingArtifacts.push(artifactId);
    }
  }

  // Everything still to build, not just the first hop apply blocks on.
  const missingPrerequisites = collectMissingPrerequisites({
    requiredArtifactIds: [...requiredArtifactIds],
    schema,
    buildOrder: context.graph.getBuildOrder(),
    completed: context.completed,
  });

  // Build context files from all existing artifacts in schema
  const contextFiles: Record<string, string[]> = {};
  for (const artifact of schema.artifacts) {
    const outputs = resolveArtifactOutputs(changeDir, artifact.generates);
    if (outputs.length > 0) {
      contextFiles[artifact.id] = outputs;
    }
  }

  // Parse every concrete file matched by apply.tracks. A tracking path may be
  // a glob owned by an artifact with any ID, so treating it as one literal
  // path loses task evidence for valid custom schemas.
  let parsedTasks: LocatedTask[] = [];
  const unavailableTrackingFiles: Array<{ path: string; reason: string }> = [];
  let tracksFileExists = false;
  if (tracksFile) {
    const tracksPaths = resolveArtifactOutputs(changeDir, tracksFile);
    tracksFileExists = tracksPaths.length > 0;
    for (const tracksPath of tracksPaths) {
      try {
        const tasksContent = await fs.promises.readFile(tracksPath, 'utf-8');
        parsedTasks.push(...parseLocatedTasks(tasksContent, tracksPath));
      } catch (error) {
        const code = (error as NodeJS.ErrnoException)?.code;
        const message = error instanceof Error ? error.message : String(error);
        unavailableTrackingFiles.push({
          path: tracksPath,
          reason: code && !message.includes(code) ? `${code}: ${message}` : message,
        });
      }
    }
  }
  const tasks = toTaskItems(parsedTasks);

  // Calculate progress over every checkbox in the file, listed or not, so these
  // numbers match `openspec list` and archive's incomplete-task check.
  const total = parsedTasks.length;
  const complete = parsedTasks.filter((task) => task.done).length;
  const remaining = total - complete;

  // Determine state and instruction
  let state: ApplyInstructions['state'];
  let instruction: string;

  if (missingArtifacts.length > 0) {
    state = 'blocked';
    const chain =
      missingPrerequisites.length > missingArtifacts.length
        ? `\nNot created yet, in build order: ${missingPrerequisites.join(', ')}.` +
          ` Build the ones this change needs before applying - the schema says which are conditional.`
        : '';
    instruction =
      `Cannot apply this change yet. Missing artifacts: ${missingArtifacts.join(', ')}.${chain}` +
      `\n${describeArtifactRemedy(
        changeName,
        // Only name one when one is left: the first of several would be the
        // schema's conditional artifact as often as not.
        missingPrerequisites.length === 1 ? missingPrerequisites[0] : undefined,
        { many: missingPrerequisites.length > 1 }
      )}`;
  } else if (tracksFile && !tracksFileExists) {
    // Tracking file configured but doesn't exist yet
    const tracksFilename = path.basename(tracksFile);
    state = 'blocked';
    instruction =
      `The ${tracksFilename} file is missing and must be created.` +
      `\n${describeArtifactRemedy(changeName, findArtifactIdFor(schema, tracksFile))}`;
  } else if (tracksFile && unavailableTrackingFiles.length > 0 && tasks.length === 0) {
    state = 'blocked';
    instruction = 'No readable task descriptions are available.';
  } else if (tracksFile && tracksFileExists && tasks.length === 0) {
    // Tracking file exists but lists nothing an agent can work on: either no
    // checkboxes at all, or only checkboxes with no text after them.
    const tracksFilename = path.basename(tracksFile);
    state = 'blocked';
    instruction =
      `The ${tracksFilename} file exists but contains no tasks to work on.` +
      `\nAdd tasks to ${tracksFilename}, or rebuild it: ${describeArtifactRemedy(changeName, findArtifactIdFor(schema, tracksFile))}`;
  } else if (
    tracksFile &&
    unavailableTrackingFiles.length === 0 &&
    remaining === 0 &&
    total > 0
  ) {
    state = 'all_done';
    instruction = 'All tracked tasks are complete.\nReview or verify the change as appropriate before archiving.';
  } else if (!tracksFile) {
    // No tracking file configured in schema - ready to apply
    state = 'ready';
    instruction = applyInstruction?.trim() ?? 'All required artifacts complete. Proceed with implementation.';
  } else {
    state = 'ready';
    instruction = applyInstruction?.trim() ?? 'Read context files, work through pending tasks, mark complete as you go.\nPause if you hit blockers or need clarification.';
  }

  if (unavailableTrackingFiles.length > 0) {
    const unavailableDetails = unavailableTrackingFiles
      .map((file) => `- ${file.path}: ${file.reason}`)
      .join('\n');
    instruction += `\nTask completion is not verified because tracking evidence was unavailable:\n${unavailableDetails}`;
  }

  const warnings = [
    ...(context.warnings ?? []),
    ...(await collectApplyWarnings({
      state,
      schema,
      changeDir,
      changeName,
      skippedArtifacts: context.skippedArtifacts,
    })),
  ];

  return {
    changeName,
    changeDir,
    schemaName: context.schemaName,
    ...(context.preset ? { preset: context.preset.name } : {}),
    contextFiles,
    progress: { total, complete, remaining },
    tasks,
    taskTrackingConfigured: tracksFile !== null,
    ...(unavailableTrackingFiles.length > 0 ? { unavailableTrackingFiles } : {}),
    state,
    missingArtifacts: missingArtifacts.length > 0 ? missingArtifacts : undefined,
    ...(missingPrerequisites.length > 0 ? { missingPrerequisites } : {}),
    ...(warnings.length > 0 ? { warnings } : {}),
    instruction,
    ...(references !== undefined ? { references } : {}),
    ...operationInputs,
  };
}

export async function applyInstructionsCommand(options: ApplyInstructionsOptions): Promise<void> {
  // Resolve (and banner) before the spinner starts so stderr stays readable.
  const root = await resolveRootForCommand(options, { json: options.json });
  if (!root) {
    return;
  }

  let spinner: Ora | undefined;
  if (!options.json) {
    const { default: ora } = await import('ora');
    spinner = ora('Generating apply instructions...').start();
  }

  try {
    const planningHome = toPlanningHome(root);
    const projectRoot = root.path;
    const changeName = await validateChangeExists(
      options.change,
      projectRoot,
      root.changesDir,
      { newChangeHint: withStoreFlag(root, `${workflowExecutable()} new change <name>`) }
    );

    // Validate schema if explicitly provided
    if (options.schema) {
      validateSchemaExists(options.schema, projectRoot);
    }

    // One parsed config snapshot supplies schema fallback, references, context,
    // and operation guidance for this command.
    const { projectConfig, references } = await loadRootConfigContext(root);
    const preset = loadChangePreset(getChangeDir(planningHome, changeName), projectRoot);
    const instructions: ApplyInstructions = {
      ...(await generateApplyInstructions(projectRoot, changeName, options.schema, {
        planningHome,
        references,
        projectConfig,
      })),
      ...loadOperationLifecycle(root, 'apply', process.cwd(), preset),
    };

    spinner?.stop();

    if (options.json) {
      printJson({ ...instructions, root: toRootOutput(root) });
      return;
    }

    printApplyInstructionsText(instructions);
  } catch (error) {
    spinner?.stop();
    throw error;
  }
}

export function printApplyInstructionsText(instructions: ApplyInstructions): void {
  const { changeName, schemaName, contextFiles, progress, tasks, state, missingArtifacts, warnings, instruction } = instructions;

  printText(`## Apply: ${changeName}`);
  printText(`Schema: ${schemaName}`);
  if (instructions.preset) {
    printText(`Preset: ${instructions.preset}`);
  }
  printText();

  if (instructions.references && instructions.references.length > 0) {
    printText(renderReferencedStoresSection(instructions.references));
    printText();
  }

  // Warning for blocked state
  if (state === 'blocked' && missingArtifacts) {
    printText('### ⚠️ Blocked');
    printText();
    printText(`Missing artifacts: ${missingArtifacts.join(', ')}`);
    if (
      instructions.missingPrerequisites &&
      instructions.missingPrerequisites.length > missingArtifacts.length
    ) {
      printText(
        `Not created yet, in build order: ${instructions.missingPrerequisites.join(', ')}`
      );
    }
    printText();
  }

  if (warnings && warnings.length > 0) {
    printText('### ⚠️ Warnings');
    printText();
    for (const warning of warnings) {
      printText(`- ${warning}`);
    }
    printText();
  }

  // Context files (dynamically from schema)
  const contextFileEntries = Object.entries(contextFiles);
  if (contextFileEntries.length > 0) {
    printText('### Context Files');
    for (const [artifactId, filePaths] of contextFileEntries) {
      for (const filePath of filePaths) {
        printText(`- ${artifactId}: ${filePath}`);
      }
    }
    printText();
  }

  // Progress (only show if we have tracking)
  if (progress.total > 0 || tasks.length > 0) {
    printText('### Progress');
    if (state === 'all_done') {
      printText(`${progress.complete}/${progress.total} complete ✓`);
    } else {
      printText(`${progress.complete}/${progress.total} complete`);
    }
    printText();
  }

  // Tasks
  if (tasks.length > 0) {
    printText('### Tasks');
    for (const task of tasks) {
      const checkbox = task.done ? '[x]' : '[ ]';
      printText(`- ${checkbox} ${task.description}`);
    }
    printText();
  }

  // Instruction
  printText('### Instruction');
  printText(instruction);
  printText();

  printOperationInputsText(instructions);
  printLifecycleText(instructions);
}

/** Names the preset in use, on a line of its own. */
function printPresetLine({ preset }: { preset?: string }): void {
  if (preset) {
    printText(`Preset: ${preset}`);
    printText();
  }
}

export function generateArchiveInstructions(
  changeName: string,
  projectConfig: ProjectConfig | null,
  preset?: Preset
): ArchiveInstructions {
  return {
    changeName,
    ...(preset ? { preset: preset.name } : {}),
    ...loadOperationInputs(combineSettings(preset, projectConfig), 'archive'),
  };
}

export async function archiveInstructionsCommand(
  options: ArchiveInstructionsOptions
): Promise<void> {
  const root = await resolveRootForCommand(options, { json: options.json });
  if (!root) {
    return;
  }

  let spinner: Ora | undefined;
  if (!options.json) {
    const { default: ora } = await import('ora');
    spinner = ora('Loading archive inputs...').start();
  }

  try {
    const changeName = await validateChangeExists(
      options.change,
      root.path,
      root.changesDir,
      { newChangeHint: withStoreFlag(root, `${workflowExecutable()} new change <name>`) }
    );
    const preset = loadChangePreset(path.join(root.changesDir, changeName), root.path);
    const projectConfig = readProjectConfig(root.path);
    const instructions: ArchiveInstructions = {
      ...generateArchiveInstructions(changeName, projectConfig, preset),
      ...loadOperationLifecycle(root, 'archive', process.cwd(), preset),
    };

    spinner?.stop();

    if (options.json) {
      printJson({ ...instructions, root: toRootOutput(root) });
      return;
    }

    printArchiveInstructionsText(instructions);
  } catch (error) {
    spinner?.stop();
    throw error;
  }
}

export function printArchiveInstructionsText(instructions: ArchiveInstructions): void {
  printText(`## Archive Inputs: ${instructions.changeName}`);
  printText();
  printPresetLine(instructions);
  printOperationInputsText(instructions);
  printLifecycleText(instructions);
}

/**
 * `openspec instructions create`: inputs for creating a new change. Needs no
 * change, only the resolved root's context and Create lifecycle actions.
 */
export async function createInstructionsCommand(
  options: Omit<InstructionsOptions, 'change'>
): Promise<void> {
  // Like `openspec context`, report a missing root instead of resolving an
  // implicit one: create workflows use this read as their project check.
  const root = await resolveRootForCommand(options, {
    json: options.json,
    failurePayload: { root: null },
    allowImplicitRoot: false,
  });
  if (!root) {
    return;
  }

  let preset: Preset | undefined;
  try {
    preset = choosePresetForNewChange(options, root.path);
    if (options.schema) {
      validateSchemaExists(options.schema, root.path);
    }
  } catch (error) {
    if (!options.json) {
      throw error;
    }
    // `root` shows that the project is set up, so this isn't the project check failing.
    printJson({ root: toRootOutput(root), status: [statusFromError(error)] });
    process.exitCode = 1;
    return;
  }

  // Create has no operation guidance; it shares only the project context.
  const context = combineSettings(preset, readProjectConfig(root.path))?.context;
  const instructions: CreateInstructions = {
    ...(preset ? { preset: preset.name } : {}),
    ...(context !== undefined && context.trim().length > 0 ? { context } : {}),
    ...loadOperationLifecycle(root, 'create', process.cwd(), preset),
  };

  if (options.json) {
    printJson({ ...instructions, root: toRootOutput(root) });
    return;
  }

  printText('## Create Inputs');
  printText();
  printPresetLine(instructions);
  printOperationInputsText(instructions);
  printLifecycleText(instructions);
}

function printLifecycleText(fields: OperationLifecycleFields): void {
  if (fields.lifecycleError) {
    printText('### Lifecycle Config Error');
    for (const issue of fields.lifecycleError.issues) {
      printText(`- ${issue}`);
    }
    printText(`Fix: ${fields.lifecycleError.fix}`);
    printText();
    return;
  }
  if (!fields.lifecycle) {
    return;
  }
  printText('### Lifecycle Actions');
  for (const checkpoint of ['before', 'completed'] as const) {
    for (const action of fields.lifecycle[checkpoint] ?? []) {
      printText(`- ${checkpoint}: ${action.id} (${action.mode}): ${sanitizeInline(action.title, Infinity)}`);
      if (action.description) {
        printText(`  ${sanitizeInline(action.description, Infinity)}`);
      }
      for (const line of action.instructions.split('\n')) {
        printText(`  | ${line}`);
      }
    }
  }
  printText();
  printText(fields.lifecycle.handling);
  printText();
}

function printOperationInputsText(inputs: {
  context?: string;
  operationGuidance?: string[];
}): void {
  if (inputs.context) {
    printText('### Project Context (required instruction input)');
    // Printed verbatim on purpose. Escaping a leading `#` would also fire inside
    // fenced code (`# install deps`), so heading forgery is not guarded here.
    printText(inputs.context);
    printText();
  }

  if (inputs.operationGuidance && inputs.operationGuidance.length > 0) {
    printText('### Operation Guidance (advisory)');
    for (const guidance of inputs.operationGuidance) {
      printText(`- ${sanitizeInline(guidance, Infinity)}`);
    }
    printText();
  }

  if (!inputs.context && !inputs.operationGuidance) {
    printText('No project context or operation guidance configured.');
  }
}
