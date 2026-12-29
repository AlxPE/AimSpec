import { describe,it,expect,afterEach } from 'vitest';
import fs from 'node:fs';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { parse, stringify } from 'yaml';
import { settleFixtureSync } from '../helpers/stable-fixture.js';

const cli=path.resolve('bin/aimspec.js');
const roots:string[]=[];
function fixture(){const root=fs.mkdtempSync(path.join(os.tmpdir(),'aimspec-cli-'));roots.push(root);return root;}
function run(root:string,args:string[],ok=true){
 if(args[0]==='archive')settleFixtureSync(root);
 const r=spawnSync(process.execPath,[cli,...args],{cwd:root,encoding:'utf8',timeout:30000,env:{...process.env,HOME:path.join(root,'.state/isolated'),USERPROFILE:path.join(root,'.state/isolated'),NO_COLOR:'1',DO_NOT_TRACK:'1',OPENSPEC_TELEMETRY:'0',XDG_CONFIG_HOME:path.join(root,'.state/config'),XDG_DATA_HOME:path.join(root,'.state/data')}});
 if(ok)expect(r.status,[r.stderr,r.stdout,r.error?.message].filter(Boolean).join('\n')).toBe(0);else expect(r.status).not.toBe(0);return r;
}
function standardMode(root:string){
 const file=path.join(root,'openspec/aimspec.json');
 fs.writeFileSync(file,JSON.stringify({...JSON.parse(fs.readFileSync(file,'utf8')),strictArchive:false}));
}
afterEach(()=>{for(const root of roots.splice(0))fs.rmSync(root,{recursive:true,force:true});});
describe('real AimSpec executable',()=>{
 it('initializes, binds, selects specialists, resolves hooks and preserves updates',()=>{
  const root=fixture();run(root,['init','--tools','codex','--scope','project']);
  const skill=fs.readFileSync(path.join(root,'.agents/skills/openspec-apply-change/SKILL.md'),'utf8');expect(skill).toContain('aimspec instructions apply');expect(skill).toContain('Bash(aimspec:*)');
  expect(skill).not.toContain('openspec instructions apply');
  const skills=path.join(root,'.agents/skills');
  expect(fs.readFileSync(path.join(skills,'openspec-update-change/SKILL.md'),'utf8')).toContain('aimspec update CLI');
  expect(fs.readFileSync(path.join(skills,'openspec/references/answers.md'),'utf8')).toContain('aimspec <command> --help');
  fs.mkdirSync(path.join(root,'docs'));fs.writeFileSync(path.join(root,'docs/PRD.md'),'# Product\nFR-1: Inspect a catalog.');run(root,['configure','--prd','docs/PRD.md']);
  const selected=JSON.parse(run(root,['specialists','--stage','apply','--risk','high','--json']).stdout);expect(selected.roles.map((r:any)=>r.id)).toEqual(['engineering','review']);
  run(root,['new','change','sample-change']);
  fs.writeFileSync(path.join(root,'openspec/changes/sample-change/.openspec.yaml'),'schema: spec-driven\ncreated: 2026-01-01\nskip_specs: true\n'.replaceAll('\n','\n'));
  fs.writeFileSync(path.join(root,'openspec/changes/sample-change/tasks.md'),'- [x] Implement and verify.\n');
  const archive=JSON.parse(run(root,['instructions','archive','--change','sample-change','--json']).stdout);
  const hook=archive.lifecycle.before.find((a:any)=>a.id==='aimspec-reconcile-prd');expect(hook.instructions).toContain('Wait for the answer');expect(hook.instructions).toContain('aimspec review check');
  const apply=JSON.parse(run(root,['instructions','apply','--change','sample-change','--json']).stdout);expect(apply.lifecycle.completed.some((a:any)=>a.id==='aimspec-reconcile-prd')).toBe(true);
  fs.writeFileSync(path.join(root,'openspec/changes/sample-change/prd-review.json'),JSON.stringify({verification:{check:'Run fixture checks',result:'passed',evidence:'Expected output matched'},outcome:'no-impact',rationale:'The existing FR-1 summary covers the completed internal change.',sections:['FR-1'],inputs:[],consistency:'passed',clarification:{status:'not-needed',summary:'No affected product decision is ambiguous.'}}));
  fs.mkdirSync(path.join(root,'nested'));
  run(path.join(root,'nested'),['review','record','sample-change']);run(path.join(root,'nested'),['review','check','sample-change']);
  const bindingBefore=fs.readFileSync(path.join(root,'openspec/aimspec.json'),'utf8');
  const dry=run(root,['update','--dry-run','--json']);expect(()=>JSON.parse(dry.stdout)).not.toThrow();
  fs.mkdirSync(path.join(root,'.claude'),{recursive:true});
  const updated=run(root,['update','--force']);
  expect(updated.stdout).not.toMatch(/\bopenspec (?:init|update|config)\b/);
  expect(fs.readFileSync(path.join(root,'openspec/aimspec.json'),'utf8')).toBe(bindingBefore);
  run(root,['review','check','sample-change']);
 });
 it('uses the installed executable in success, blocked and human workflow output',()=>{
  const root=fixture();run(root,['init','--tools','codex','--scope','project']);
  const created=run(root,['new','change','command-check']).stdout;expect(created).toContain('Next: aimspec status');expect(created).not.toContain('Next: openspec');
  for(const args of [
   ['status','--change','command-check','--json'],['status','--all','--json'],
   ['instructions','proposal','--change','command-check','--json'],
   ['instructions','apply','--change','command-check','--json'],
   ['instructions','archive','--change','command-check','--json'],['instructions','create','--json'],
  ]){
   const output=run(root,args).stdout;expect(()=>JSON.parse(output)).not.toThrow();
   expect(output).not.toMatch(/\bopenspec (?:status|instructions|list|show|validate|new|archive|init)\b/);
  }
  expect(run(root,['status','--change','command-check']).stdout).toContain('aimspec instructions proposal');
  const proposal=run(root,['instructions','proposal','--change','command-check']).stdout;
  expect(proposal).toContain('aimspec list');expect(proposal).toContain('openspec/');
  const skill=fs.readFileSync(path.join(root,'.agents/skills/openspec-propose/SKILL.md'),'utf8');expect(skill).toContain('name: openspec-propose');
 });
 it('preserves project-authored OpenSpec commands in tasks, config and custom schemas', () => {
  const root = fixture();
  run(root, ['init', '--tools', 'codex', '--scope', 'project']);
  run(root, ['new', 'change', 'authored-text']);
  const change = path.join(root, 'openspec', 'changes', 'authored-text');
  const task = '1.1 Show openspec validate verbatim';
  const literal = 'Keep openspec validate in the example.';
  fs.writeFileSync(path.join(change, 'tasks.md'), `- [ ] ${task}\n`);
  const configPath = path.join(root, 'openspec', 'config.yaml');
  const config = parse(fs.readFileSync(configPath, 'utf8'));
  config.context = literal;
  config.rules = { proposal: [literal] };
  config.lifecycle.actions['aimspec-specialists'].instructions = literal;
  fs.writeFileSync(configPath, stringify(config));

  const applyArgs = ['instructions', 'apply', '--change', 'authored-text'];
  const proposalArgs = ['instructions', 'proposal', '--change', 'authored-text'];
  const apply = JSON.parse(run(root, [...applyArgs, '--json']).stdout);
  expect(apply.tasks[0].description).toBe(task);
  expect(apply.context).toBe(literal);
  expect(apply.lifecycle.before[0].instructions).toBe(literal);
  expect(apply.warnings).toEqual(expect.arrayContaining([expect.stringContaining('aimspec validate')]));
  expect(run(root, applyArgs).stdout).toContain(task);

  const proposal = JSON.parse(run(root, [...proposalArgs, '--json']).stdout);
  expect(proposal.rules).toEqual([literal]);
  expect(proposal.instruction).toContain('aimspec list');

  const bundledSchema = path.resolve('schemas', 'spec-driven');
  const projectSchema = path.join(root, 'openspec', 'schemas', 'spec-driven');
  fs.cpSync(bundledSchema, projectSchema, { recursive: true });
  const schemaPath = path.join(projectSchema, 'schema.yaml');
  const schema = parse(fs.readFileSync(schemaPath, 'utf8'));
  schema.apply.instruction = literal;
  schema.artifacts.find((artifact: { id: string }) => artifact.id === 'proposal').instruction = literal;
  fs.writeFileSync(schemaPath, stringify(schema));
  fs.writeFileSync(path.join(projectSchema, 'templates', 'proposal.md'), literal);
  expect(JSON.parse(run(root, [...applyArgs, '--json']).stdout).instruction).toBe(literal);
  const custom = JSON.parse(run(root, [...proposalArgs, '--json']).stdout);
  expect(custom.instruction).toBe(literal);
  expect(custom.template.trim()).toBe(literal);
 });
 it('retains the original executable hints outside AimSpec mode',()=>{
  const root=fixture();const result=spawnSync(process.execPath,[path.resolve('bin/openspec.js'),'new','change','upstream-check'],{cwd:root,encoding:'utf8',timeout:30000,env:{...process.env,AIMSPEC_MODE:'0',DO_NOT_TRACK:'1',OPENSPEC_TELEMETRY:'0',XDG_CONFIG_HOME:path.join(root,'.state/config'),XDG_DATA_HOME:path.join(root,'.state/data')}});
  expect(result.status,result.stderr).toBe(0);expect(result.stdout).toContain('Next: openspec status');
 });
 it('exposes proportional closure checks in core without adding a Verify skill or task authority',()=>{
  const root=fixture();run(root,['init','--tools','codex','--scope','project']);
  expect(fs.existsSync(path.join(root,'.agents/skills/openspec-verify-change'))).toBe(false);
  run(root,['new','change','closure-check']);
  fs.writeFileSync(path.join(root,'openspec/changes/closure-check/.openspec.yaml'),'schema: spec-driven\ncreated: 2026-12-14\nskip_specs: true\n');
  fs.writeFileSync(path.join(root,'openspec/changes/closure-check/tasks.md'),'- [x] Apply a tiny change and execute its relevant check.\n');
  for(const phase of ['apply','archive']){
   const output=JSON.parse(run(root,['instructions',phase,'--change','closure-check','--json']).stdout);
   const actions=phase==='apply'?output.lifecycle.completed:output.lifecycle.before;
   const action=actions.find(a=>a.id==='aimspec-reconcile-prd');
   expect(action.instructions).toContain('--stage verify');expect(action.instructions).toContain('native acceptance to executed checks');
   expect(action.instructions).toContain('existing tasks/evidence');
  }
  const policy=fs.readFileSync(path.join(root,'openspec/extensions/aimspec/prd/policy.md'),'utf8');
  expect(policy).toContain('rendered/DOM');expect(policy).toContain('unique per-change/run');
  expect(policy).toContain('AimSpec archive command enforces declared spec delivery');
  expect(fs.existsSync(path.join(root,'BACKLOG.json'))).toBe(false);
 });
 it('keeps missing-review rejection distinct from deliberately raw archive behavior',()=>{
  const root=fixture();run(root,['init','--tools','codex','--scope','project']);
  fs.mkdirSync(path.join(root,'docs'));fs.writeFileSync(path.join(root,'docs/PRD.md'),'# Product\nFR-1: A local demonstration.');run(root,['configure','--prd','docs/PRD.md']);
  standardMode(root);run(root,['new','change','raw-boundary']);
  const change=path.join(root,'openspec/changes/raw-boundary');
  fs.writeFileSync(path.join(change,'.openspec.yaml'),'schema: spec-driven\ncreated: 2026-12-14\nskip_specs: true\n');
  fs.writeFileSync(path.join(change,'proposal.md'),'# Proposal\n\n## Why\nExercise the low-level boundary.\n\n## What Changes\nA documentation-only control.\n\n## Impact\nSynthetic fixture only.\n');
  fs.writeFileSync(path.join(change,'tasks.md'),'- [x] Complete the synthetic fixture.\n');
  run(root,['review','check','raw-boundary'],false);
  const result=run(root,['archive','raw-boundary','--yes','--skip-specs','--json']);expect(JSON.parse(result.stdout)).toBeDefined();
  expect(fs.existsSync(change)).toBe(false);
  const archived=fs.readdirSync(path.join(root,'openspec/changes/archive')).find(n=>n.endsWith('-raw-boundary'));
  expect(archived).toBeDefined();expect(fs.existsSync(path.join(root,'openspec/changes/archive',archived!,'prd-review.json'))).toBe(false);
 });
 it('preserves the native spec template and accepted requirements across two archives',()=>{
  const template=fs.readFileSync(path.resolve('schemas/spec-driven/templates/spec.md'),'utf8').replace(/\r\n/g,'\n');
  expect(crypto.createHash('sha256').update(template).digest('hex')).toBe('1cccfb573f031c6352bed2a879b7035ff710bc909112fc23d10bdcfcdd8d4318');
  const root=fixture();run(root,['init','--tools','codex','--scope','project']);
  standardMode(root);
  const first='### Requirement: Saved entries\nThe system SHALL display saved entries.\n\n#### Scenario: Display existing entries\n- **WHEN** an entry was saved\n- **THEN** its title is visible\n';
  const second='### Requirement: Remove entries\nThe system SHALL remove a selected entry.\n\n#### Scenario: Remove one entry\n- **WHEN** the user removes an entry\n- **THEN** that entry is absent and other entries remain\n';
  for(const [name,body] of [['save-entries',first],['remove-entries',second]]){
   run(root,['new','change',name]);const change=path.join(root,'openspec/changes',name);
   fs.mkdirSync(path.join(change,'specs/demo-entries'),{recursive:true});
   fs.writeFileSync(path.join(change,'proposal.md'),'# Proposal\n\n## Why\nExercise native requirement preservation.\n\n## What Changes\nAdd one accepted demo requirement.\n\n## Impact\nSynthetic fixture only.\n');
   fs.writeFileSync(path.join(change,'tasks.md'),'- [x] Implement and verify the synthetic requirement.\n');
   fs.writeFileSync(path.join(change,'specs/demo-entries/spec.md'),'## ADDED Requirements\n\n'+body);
   run(root,['archive',name,'--yes','--json']);
   const main=fs.readFileSync(path.join(root,'openspec/specs/demo-entries/spec.md'),'utf8');expect(main).toContain(first.trim());
   if(name==='remove-entries')expect(main).toContain(second.trim());
  }
 });
 it('blocks skipped synchronization even with no-validate and preserves active files and receipt',()=>{
  const root=fixture();run(root,['init','--tools','codex','--scope','project']);standardMode(root);run(root,['new','change','missed-sync']);
  const change=path.join(root,'openspec/changes/missed-sync');
  const requirement='### Requirement: New behavior\nThe system SHALL expose new behavior.\n\n#### Scenario: Expose behavior\n- **WHEN** requested\n- **THEN** it is visible\n';
  fs.mkdirSync(path.join(change,'specs/demo'),{recursive:true});fs.writeFileSync(path.join(change,'specs/demo/spec.md'),'## ADDED Requirements\n'+requirement);
  fs.writeFileSync(path.join(change,'tasks.md'),'- [x] Complete synthetic implementation.\n');fs.writeFileSync(path.join(root,'PRD.md'),'FR-1: New behavior.');
  run(root,['configure','--prd','PRD.md']);
  const receiptPath=path.join(change,'prd-review.json');
  fs.writeFileSync(receiptPath,JSON.stringify({outcome:'no-impact',rationale:'FR-1 already describes the behavior.',sections:['FR-1'],inputs:[],consistency:'passed',clarification:{status:'not-needed',summary:'No ambiguity.'}}));
  run(root,['review','record','missed-sync']);
  const receipt=fs.readFileSync(receiptPath,'utf8');
  const before=fs.readFileSync(path.join(change,'specs/demo/spec.md'));
  const diagnostic=JSON.parse(run(root,['sync','check','missed-sync','--json'],false).stdout);expect(diagnostic.status).toBe('pending');
  for(const validation of [[],['--no-validate']]){
   const blocked=JSON.parse(run(root,['archive','missed-sync','--yes','--skip-specs','--json',...validation],false).stdout);
   expect(blocked.status[0].code).toBe('archive_specs_unsynchronized');expect(blocked.status[0].fix).toContain('aimspec sync check');
   expect(fs.existsSync(change)).toBe(true);expect(fs.readFileSync(path.join(change,'specs/demo/spec.md'))).toEqual(before);
   expect(fs.readFileSync(path.join(change,'prd-review.json'),'utf8')).toBe(receipt);
   expect(fs.existsSync(path.join(root,'openspec/specs/demo/spec.md'))).toBe(false);
   expect(fs.existsSync(path.join(root,'openspec/changes/archive'))&&fs.readdirSync(path.join(root,'openspec/changes/archive')).some(name=>name.endsWith('-missed-sync'))).toBe(false);
  }
  run(root,['archive','missed-sync','--yes','--json']);expect(fs.existsSync(change)).toBe(false);
  expect(fs.readFileSync(path.join(root,'openspec/specs/demo/spec.md'),'utf8')).toContain(requirement.trim());
 });
 it('rejects self-renames in read-only check and guarded archive without movement',()=>{
  const root=fixture();run(root,['init','--tools','codex','--scope','project']);standardMode(root);run(root,['new','change','self-rename']);
  const change=path.join(root,'openspec/changes/self-rename');const main=path.join(root,'openspec/specs/demo/spec.md');const source=path.join(change,'specs/demo/spec.md');
  fs.mkdirSync(path.dirname(main),{recursive:true});fs.writeFileSync(main,'# Demo\n\n## Purpose\nA synthetic capability for native self-rename rejection.\n\n## Requirements\n\n### Requirement: A\nThe system SHALL show this behavior.\n\n#### Scenario: Available\n- **WHEN** requested\n- **THEN** it is visible\n');
  fs.mkdirSync(path.dirname(source),{recursive:true});fs.writeFileSync(source,'## RENAMED Requirements\n- FROM: `### Requirement: A`\n- TO: `### Requirement: A`\n');fs.writeFileSync(path.join(change,'tasks.md'),'- [x] Complete synthetic fixture.\n');
  const sourceBefore=fs.readFileSync(source);const mainBefore=fs.readFileSync(main);
  const diagnostic=JSON.parse(run(root,['sync','check','self-rename','--json'],false).stdout);expect(diagnostic.status).toBe('invalid');
  const blocked=JSON.parse(run(root,['archive','self-rename','--yes','--skip-specs','--no-validate','--json'],false).stdout);expect(blocked.status[0].code).toBe('archive_specs_unsynchronized');
  expect(fs.existsSync(change)).toBe(true);expect(fs.readFileSync(source)).toEqual(sourceBefore);expect(fs.readFileSync(main)).toEqual(mainBefore);
  expect(fs.existsSync(path.join(root,'openspec/changes/archive'))&&fs.readdirSync(path.join(root,'openspec/changes/archive')).some(name=>name.endsWith('-self-rename'))).toBe(false);
 });
 it.each(['chain','cycle','retirement'])('archives native automatic rename combinations: %s',kind=>{
  const root=fixture();run(root,['init','--tools','codex','--scope','project']);standardMode(root);run(root,['new','change','rename-combination']);
  const change=path.join(root,'openspec/changes/rename-combination');const main=path.join(root,'openspec/specs/demo/spec.md');
  fs.mkdirSync(path.dirname(main),{recursive:true});fs.writeFileSync(main,'# Demo\n\n## Purpose\nA synthetic capability for native combined operation archive checks.\n\n## Requirements\n\n### Requirement: A\nThe system SHALL expose this behavior.\n\n#### Scenario: Available\n- **WHEN** requested\n- **THEN** it is available\n');
  let delta='## RENAMED Requirements\n- FROM: `### Requirement: A`\n- TO: `### Requirement: B`\n';
  if(kind==='retirement'){
   delta+='\n## REMOVED Requirements\n- `### Requirement: B`\n';fs.writeFileSync(path.join(change,'.openspec.yaml'),'schema: spec-driven\nretire_capabilities: true\n');
  }else delta+='- FROM: `### Requirement: B`\n- TO: `### Requirement: '+(kind==='chain'?'C':'A')+'`\n';
  fs.mkdirSync(path.join(change,'specs/demo'),{recursive:true});fs.writeFileSync(path.join(change,'specs/demo/spec.md'),delta);fs.writeFileSync(path.join(change,'tasks.md'),'- [x] Complete synthetic checks.\n');
  run(root,['archive','rename-combination','--yes','--json']);expect(fs.existsSync(change)).toBe(false);
  if(kind==='retirement')expect(fs.existsSync(main)).toBe(false);else expect(fs.readFileSync(main,'utf8')).toContain('### Requirement: '+(kind==='chain'?'C':'A'));
 });
 it('rolls native automatic writes back when no-validate leaves a declared retirement incomplete',()=>{
  const root=fixture();run(root,['init','--tools','codex','--scope','project']);standardMode(root);run(root,['new','change','incomplete-retirement']);
  const change=path.join(root,'openspec/changes/incomplete-retirement');const main=path.join(root,'openspec/specs/demo/spec.md');
  fs.mkdirSync(path.dirname(main),{recursive:true});const previous='# Demo\n\n## Purpose\nA synthetic capability for native rollback validation.\n\n## Requirements\n\n### Requirement: Gone\nThe system SHALL show behavior.\n\n#### Scenario: Available\n- **WHEN** requested\n- **THEN** it is visible\n';fs.writeFileSync(main,previous);
  fs.writeFileSync(path.join(change,'.openspec.yaml'),'schema: spec-driven\nretire_capabilities: true\n');fs.writeFileSync(path.join(change,'tasks.md'),'- [x] Complete synthetic fixture.\n');
  fs.mkdirSync(path.join(change,'specs/demo'),{recursive:true});fs.writeFileSync(path.join(change,'specs/demo/spec.md'),'## REMOVED Requirements\n- `### Requirement: Gone`\n');
  const blocked=JSON.parse(run(root,['archive','incomplete-retirement','--yes','--no-validate','--json'],false).stdout);
  expect(blocked.status[0].code).toBe('archive_specs_unsynchronized');expect(fs.existsSync(change)).toBe(true);expect(fs.readFileSync(main,'utf8')).toBe(previous);
 });
 it('checks only the explicit store and allows manually delivered specs through guarded skip',()=>{
  const root=fixture();const store=path.join(root,'planning');run(root,['store','setup','sync-store','--path',store,'--no-init-git','--json']);
  run(root,['new','change','store-sync','--store','sync-store']);const change=path.join(store,'openspec/changes/store-sync');
  const requirement='### Requirement: Store behavior\nThe system SHALL expose store behavior.\n\n#### Scenario: Available\n- **WHEN** requested\n- **THEN** it is available\n';
  fs.mkdirSync(path.join(change,'specs/area/demo'),{recursive:true});fs.writeFileSync(path.join(change,'specs/area/demo/spec.md'),'## ADDED Requirements\n'+requirement);
  fs.writeFileSync(path.join(change,'tasks.md'),'- [x] Complete fixture.\n');
  expect(JSON.parse(run(root,['sync','check','store-sync','--store','sync-store','--json'],false).stdout).status).toBe('pending');
  fs.mkdirSync(path.join(store,'openspec/specs/area/demo'),{recursive:true});fs.writeFileSync(path.join(store,'openspec/specs/area/demo/spec.md'),'# Demo\n\n## Purpose\nA synthetic capability to validate explicit store selection.\n\n## Requirements\n\n'+requirement);
  expect(JSON.parse(run(root,['sync','check','store-sync','--store','sync-store','--json']).stdout).status).toBe('synchronized');
  run(root,['archive','store-sync','--store','sync-store','--yes','--skip-specs','--json']);expect(fs.existsSync(change)).toBe(false);
  expect(fs.existsSync(path.join(root,'openspec/specs'))).toBe(false);
 });
 it('keeps upstream skip-specs archive outside the AimSpec synchronization guard',()=>{
  const root=fixture();run(root,['init','--tools','codex','--scope','project']);run(root,['new','change','upstream-raw']);
  const change=path.join(root,'openspec/changes/upstream-raw');fs.mkdirSync(path.join(change,'specs/demo'),{recursive:true});
  fs.writeFileSync(path.join(change,'specs/demo/spec.md'),'## ADDED Requirements\n### Requirement: Behavior\nThe system SHALL show behavior.\n\n#### Scenario: Available\n- **WHEN** requested\n- **THEN** it is visible\n');fs.writeFileSync(path.join(change,'tasks.md'),'- [x] Complete fixture.\n');
  const result=spawnSync(process.execPath,[path.resolve('bin/openspec.js'),'archive','upstream-raw','--yes','--skip-specs','--json'],{cwd:root,encoding:'utf8',timeout:30000,env:{...process.env,AIMSPEC_MODE:'0',DO_NOT_TRACK:'1',OPENSPEC_TELEMETRY:'0',XDG_CONFIG_HOME:path.join(root,'.state/config'),XDG_DATA_HOME:path.join(root,'.state/data')}});
  expect(result.status,result.stderr).toBe(0);expect(fs.existsSync(change)).toBe(false);expect(fs.existsSync(path.join(root,'openspec/specs/demo/spec.md'))).toBe(false);
 });
 it('keeps explicit store configuration and receipts inside the selected store',()=>{
  const root=fixture();const store=path.join(root,'planning');
  run(root,['store','setup','team-planning','--path',store,'--no-init-git','--json']);
  run(root,['setup','--store','team-planning']);
  fs.mkdirSync(path.join(store,'docs'));fs.writeFileSync(path.join(store,'docs/PRD.md'),'# Product\nFR-1: Inspect a catalog.');
  run(root,['configure','--store','team-planning','--prd','docs/PRD.md']);
  run(root,['new','change','store-change','--store','team-planning']);
  const change=path.join(store,'openspec/changes/store-change');
  fs.writeFileSync(path.join(change,'tasks.md'),'- [x] Implement and verify.\n');
  fs.writeFileSync(path.join(change,'prd-review.json'),JSON.stringify({verification:{check:'Run fixture checks',result:'passed',evidence:'Expected output matched'},outcome:'no-impact',rationale:'The selected store PRD already covers the internal change.',sections:['FR-1'],inputs:[],consistency:'passed',clarification:{status:'not-needed',summary:'No affected product ambiguity remains.'}}));
  run(root,['review','record','store-change','--store','team-planning']);
  run(root,['review','check','store-change','--store','team-planning']);
  expect(fs.existsSync(path.join(root,'openspec/aimspec.json'))).toBe(false);
  const selected=JSON.parse(run(root,['specialists','--store','team-planning','--stage','reconcile','--risk','medium','--json']).stdout);
  expect(selected.roles.map((r:any)=>r.id)).toEqual(['product']);
 });
 it('preflights edited managed assets before upstream init changes other files',()=>{
  const root=fixture();run(root,['init','--tools','codex','--scope','project']);
  const skill=path.join(root,'.agents/skills/openspec-apply-change/SKILL.md');const before=fs.readFileSync(skill,'utf8');
  fs.writeFileSync(path.join(root,'openspec/extensions/aimspec/prd/policy.md'),'Team edit requiring conflict resolution.');
  const result=run(root,['init','--tools','codex','--scope','project'],false);expect(result.stderr).toContain('conflicts with update');expect(fs.readFileSync(skill,'utf8')).toBe(before);
 });
 it('protects customized legacy instruction blocks before cleanup',()=>{
  const root=fixture();
  const init=['init','--scope','project','--tools','codex'];
  run(root,init);
  const file=path.join(root,'AGENTS.md');
  const text='Keep this.\n<!-- OPENSPEC:START -->\nCustom instructions.\n<!-- OPENSPEC:END -->\n';
  fs.writeFileSync(file,text);
  for(const args of [init,['update','--dry-run'],['update','--force']]){
   expect(run(root,args,false).stderr).toContain('Legacy ownership conflict: AGENTS.md');
   expect(fs.readFileSync(file,'utf8')).toBe(text);
  }
 });
 it('leaves global prompts untouched on forced project updates',()=>{
  const root=fixture();
  const prompt=path.join(root,'.state/isolated/.codex/prompts/openspec-archive.md');
  fs.mkdirSync(path.dirname(prompt),{recursive:true});
  fs.writeFileSync(prompt,'Custom global instructions');
  run(root,['init','--scope','project','--tools','codex']);
  run(root,['update','--force']);
  expect(fs.readFileSync(prompt,'utf8')).toBe('Custom global instructions');
 });
 it('refuses customized generated folders before native update or reinitialization',()=>{
  const root=fixture();
  const init=['init','--tools','codex','--scope','project'];
  run(root,init);
  const folder=path.join(root,'.agents/skills/openspec-archive-change');
  const custom=path.join(folder,'local.md');
  fs.writeFileSync(custom,'Keep this file');
  for(const args of [['update','--force'],['update','--dry-run'],init]){
   expect(run(root,args,false).stderr).toContain('Skill ownership conflict');
   expect(fs.readFileSync(custom,'utf8')).toBe('Keep this file');
  }
  fs.unlinkSync(custom);
  const skill=path.join(folder,'SKILL.md');
  fs.appendFileSync(skill,'Custom instructions');
  expect(run(root,['update','--force'],false).stderr).toContain('Skill ownership conflict');
  expect(fs.readFileSync(skill,'utf8')).toContain('Custom instructions');
 });
 it('rejects inherited official-package updates, feedback and completion installation',()=>{
  const root=fixture();
  expect(run(root,['install'],false).stderr).toContain('upstream self-upgrade is disabled');
  expect(run(root,['completion','generate','bash'],false).stderr).toContain('not available');
  expect(run(root,['feedback','test'],false).stderr).toContain('upstream feedback submission is disabled');
 });
});
