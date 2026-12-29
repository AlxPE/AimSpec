import { checkSkillOwnership } from './skill-ownership.js';
import fs from 'node:fs';
import path from 'node:path';
import { projectFiles, reviewHelper } from './review.js';
import { program } from '../cli/index.js';
import { canonicalDirectory, resolveOpenSpecRoot } from '../core/root-selection.js';
import { configurePrds } from './configuration.js';
import { installAimSpec } from './install.js';
import { selectSpecialists } from './specialists.js';
import { captureRenameBodies, checkSpecSync } from './spec-sync.js';

async function selectedRoot(store?: string) {
  const root = await resolveOpenSpecRoot({ startPath: process.cwd(), store });
  if (root.source === 'implicit') throw new Error('No OpenSpec project selected; run aimspec init first.');
  return root.path;
}

export async function runAimSpec(argv = process.argv) {
  program.name('aimspec').description('AimSpec: OpenSpec with PRD reconciliation and configurable specialist guidance');
  program.commands.find(c => c.name() === 'completion')?.description('Upstream shell completion is unavailable in the AimSpec preview');
  program.commands.find(c => c.name() === 'feedback')?.description('AimSpec issue-reporting instructions')
    .action(() => { throw new Error('Report AimSpec issues at https://github.com/AlxPE/AimSpec/issues; upstream feedback submission is disabled in this fork.'); });
  program.hook('preAction', (_rootCommand, command) => {
    let current = command;
    while (current.parent) {
      if (['completion', '__complete'].includes(current.name())) throw new Error('AimSpec shell completions are not available in this preview. Use aimspec --help.');
      current = current.parent;
    }
  });
  program.commands.find(c => c.name() === 'install')?.description('AimSpec update instructions (upstream self-upgrade disabled)').action(() => { throw new Error('Install AimSpec releases from https://github.com/AlxPE/AimSpec/releases; upstream self-upgrade is disabled in this fork.'); });
  program.commands.find(c => c.name() === 'version')?.description('Report AimSpec and upstream base versions').action((options: {json?: boolean;check?:boolean}) => {
    if (options.check) throw new Error('See https://github.com/AlxPE/AimSpec/releases for AimSpec updates.');
    console.log(options.json ? JSON.stringify({ name: 'AimSpec', version: program.version(), upstream: '2.4.1' }) : `AimSpec ${program.version()} (OpenSpec 2.4.1)`);
  });
  program.hook('preAction', async (_rootCommand, command) => {
    if (!['init', 'update'].includes(command.name())) return;
    const target = path.resolve(command.args[0] ?? '.');
    if (!fs.existsSync(target)) return; // Upstream reports invalid/nonexistent targets.
    if (command.name() === 'init' && (command.opts().scope ?? process.env.OPENSPEC_SKILLS_SCOPE) === 'global') {
      throw new Error('Use project scope for AimSpec installation.');
    }
    checkSkillOwnership(target, program.version()!);
    const { detectLegacyArtifacts, hasRepoLocalLegacyRemovals, legacyCleanupDeletesOnlyReleasedOutput } =
      await import('../core/legacy-cleanup.js');
    const legacy = await detectLegacyArtifacts(target);
    if (hasRepoLocalLegacyRemovals(legacy) && !await legacyCleanupDeletesOnlyReleasedOutput(target, legacy)) {
      const paths = [...legacy.configFilesToUpdate, ...legacy.slashCommandDirs, ...legacy.slashCommandFiles];
      if (legacy.hasOpenspecAgents) paths.push('openspec/AGENTS.md');
      throw new Error('Legacy ownership conflict: ' + paths.join(', ') +
        '. Preserve your instructions, reconcile the legacy files and retry.');
    }
    if (command.name() === 'update' && !command.opts().dryRun) {
      const { UpdateCommand } = await import('../core/update.js');
      const plan = await new UpdateCommand({ dryRun: true, force: command.opts().force }).plan(target);
      if (plan.failures.length) throw new Error('Update preflight failed: ' + plan.failures.map(item => item.error).join('; '));
      if (plan.changes.some(item => item.path.startsWith('~/') || path.isAbsolute(item.path) ||
          item.path.startsWith('../') || item.action === 'delete')) {
        throw new Error('Update would remove files or change external state. Inspect the dry run and reconcile those files before retrying.');
      }
    }
    const configFile = ['config.yaml', 'config.yml'].map(name => path.join(target, 'openspec', name)).find(name => fs.existsSync(name));
    if (configFile) {
      const selected = await resolveOpenSpecRoot({startPath:target});
      if (selected.path !== canonicalDirectory(target)) return; // Never mutate a store implicitly.
    }
    installAimSpec(target, {dryRun:true, version: program.version()});
  });
  program.command('setup').description('Install AimSpec policies into an existing selected project/store')
    .option('--store <id>', 'Selected OpenSpec store').option('--dry-run', 'Show planned changes without writing').option('--json', 'Output JSON')
    .action(async (options: {store?:string;dryRun?:boolean;json?:boolean}) => {
      const result = installAimSpec(await selectedRoot(options.store), {dryRun:options.dryRun, version: program.version()});
      console.log(options.json ? JSON.stringify(result, null, 2) : `AimSpec setup: ${result.changed.length} file(s) ${options.dryRun ? 'would change' : 'updated'}.`);
    });
  program.command('configure').description('Bind existing PRDs in the selected project')
    .requiredOption('--prd <paths...>', 'Existing project-relative PRD paths').option('--store <id>', 'Selected OpenSpec store')
    .action(async (options: {prd: string[];store?:string}) => {
      const root = await selectedRoot(options.store);
      const config = configurePrds(root, options.prd);
      console.log(`PRD binding updated: ${config.prd.documents.join(', ')}`);
    });
  const inputFlag = '--project-input <files...>';
  const inputHelp = 'Live files relative to this directory with --store. Repeat the selection at review and archive.';
  program.commands.find(c => c.name() === 'archive')?.option(inputFlag, inputHelp);
  program.command('specialists').description('Select configured perspectives; runs no agents or external skills')
    .requiredOption('--stage <stage>', 'Stage or comma-separated stages: explore, propose, specs, design, apply, verify, reconcile, archive')
    .option('--risk <risk>', 'low, medium, high', 'medium').option('--topic <topic>', 'Short topic for conditional roles', '')
    .option('--store <id>', 'Selected OpenSpec store').option('--json', 'Output JSON')
    .action(async (options: {stage:string;risk:string;topic:string;store?:string;json?:boolean}) => {
      const root = await selectedRoot(options.store);
      const stages = [...new Set(options.stage.split(',').map(stage => stage.trim()))];
      const selections = stages.map(stage => selectSpecialists(root, stage, options.risk, options.topic));
      const result = selections[0];
      if (selections.length > 1) {
        const roles = [...new Map(selections.flatMap(s => s.roles).map(role => [role.id, role])).values()];
        const routing = selections.map(s => ({ stage: s.stage, roles: s.roles.map(role => role.id) }));
        if (options.json) console.log(JSON.stringify({ routing, risk: result.risk, enabled: result.enabled, roles,
          independentReviewRequired: result.independentReviewRequired }, null, 2));
        else {
          for (const s of routing) console.log(`${s.stage}: ${s.roles.join(', ') || 'disabled/none'}`);
          for (const role of roles) console.log(`${role.id}: ${role.skill ?? role.contractPath ?? 'custom contract'}\n${role.instructions}`);
          if (result.independentReviewRequired) console.log('Independent review required before closure.');
        }
        return;
      }
      if (options.json) console.log(JSON.stringify(result, null, 2));
      else {
        console.log(`Specialists for ${result.stage} (${result.risk}): ${result.roles.map(r => r.id).join(', ') || 'disabled/none'}`);
        for (const role of result.roles) {
          console.log(`${role.id}: ${role.skill ?? role.contractPath ?? 'custom contract'}`);
          console.log(role.instructions);
        }
        if (result.independentReviewRequired) console.log('Independent review required before closure; this command does not launch or attest a review.');
      }
    });
  program.command('sync').description('Inspect declared native spec synchronization')
    .command('check <change>').option(inputFlag, inputHelp).option('--store <id>', 'Selected OpenSpec store').option('--json', 'Output JSON')
    .action(async (change: string, options: {store?:string;projectInput?:string[];json?:boolean}) => {
      const result = await checkSpecSync(await selectedRoot(options.store), change, [], projectFiles(options));
      if (options.json) console.log(JSON.stringify(result, null, 2));
      else {
        console.log(`Spec synchronization ${result.status}: ${change}`);
        for (const issue of result.issues) console.log(`${issue.code}: ${issue.message}\nFix: ${issue.fix}`);
      }
      if (result.status !== 'synchronized') process.exitCode = 1;
    });
  const review = program.command('review').description('Capture/check PRD review identity without generating prose');
  for (const operation of ['record', 'check']) review.command(`${operation} <change>`).option(inputFlag, inputHelp).option('--store <id>', 'Selected OpenSpec store').option('--json', 'Output JSON')
    .action(async (change: string, options: {store?:string;projectInput?:string[];json?:boolean}) => {
      const root = await selectedRoot(options.store);
      const helper = await reviewHelper();
      const live = projectFiles(options);
      const result = operation === 'record'
        ? helper.recordReview(root, change, live, await captureRenameBodies(root, change))
        : helper.checkReview(root, change, live);
      console.log(options.json ? JSON.stringify(result, null, 2) : `PRD review ${operation === 'record' ? 'recorded' : 'current'}: ${change} (${result.outcome}).`);
    });
  program.hook('postAction', async (_rootCommand, command) => {
    if (!['init', 'update'].includes(command.name())) return;
    if (process.exitCode && process.exitCode !== 0) return;
    const report = command.opts().json ? console.error : console.log;
    const target = path.resolve(command.args[0] ?? '.');
    if (!fs.existsSync(path.join(target, 'openspec/config.yaml')) && !fs.existsSync(path.join(target, 'openspec/config.yml'))) return;
    const root = await resolveOpenSpecRoot({startPath:target});
    if (root.path !== canonicalDirectory(target)) {
      report('AimSpec store bindings were preserved. Run aimspec setup --store <id>, then aimspec configure --store <id> --prd <path> to configure the selected store explicitly.');
      return;
    }
    const result = installAimSpec(root.path, {dryRun:Boolean(command.opts().dryRun), version: program.version()});
    if (command.opts().json) return;
    report(`AimSpec ${result.previousVersion ?? 'new'} → ${result.targetVersion}. ${result.preserved.length} managed or binding files preserved.`);
    report(`AimSpec workflow: ${result.changed.length} file(s) ${command.opts().dryRun ? 'would change' : 'updated'}; project bindings preserved.`);
    report('Select existing PRDs with: aimspec configure --prd <project-relative-path>');
  });
  await program.parseAsync(argv);
}
