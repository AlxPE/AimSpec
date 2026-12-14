import { describe,it,expect,afterEach } from 'vitest';
import fs from 'node:fs';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const cli=path.resolve('bin/aimspec.js');
const roots:string[]=[];
function fixture(){const root=fs.mkdtempSync(path.join(os.tmpdir(),'aimspec-cli-'));roots.push(root);return root;}
function run(root:string,args:string[],ok=true){
 const r=spawnSync(process.execPath,[cli,...args],{cwd:root,encoding:'utf8',timeout:30000,env:{...process.env,NO_COLOR:'1',DO_NOT_TRACK:'1',OPENSPEC_TELEMETRY:'0',XDG_CONFIG_HOME:path.join(root,'.state/config'),XDG_DATA_HOME:path.join(root,'.state/data')}});
 if(ok)expect(r.status,r.stderr||r.error?.message).toBe(0);else expect(r.status).not.toBe(0);return r;
}
afterEach(()=>{for(const root of roots.splice(0))fs.rmSync(root,{recursive:true,force:true});});
describe('real AimSpec executable',()=>{
 it('initializes, binds, selects specialists, resolves hooks and preserves updates',()=>{
  const root=fixture();run(root,['init','--tools','codex','--scope','project']);
  const skill=fs.readFileSync(path.join(root,'.agents/skills/openspec-apply-change/SKILL.md'),'utf8');expect(skill).toContain('aimspec instructions apply');expect(skill).toContain('Bash(aimspec:*)');
  expect(skill).not.toContain('openspec instructions apply');
  fs.mkdirSync(path.join(root,'docs'));fs.writeFileSync(path.join(root,'docs/PRD.md'),'# Product\nFR-1: Inspect a catalog.');run(root,['configure','--prd','docs/PRD.md']);
  const selected=JSON.parse(run(root,['specialists','--stage','apply','--risk','high','--json']).stdout);expect(selected.roles.map((r:any)=>r.id)).toEqual(['engineering','review']);
  run(root,['new','change','sample-change']);
  fs.writeFileSync(path.join(root,'openspec/changes/sample-change/.openspec.yaml'),'schema: spec-driven\ncreated: 2026-01-01\nskip_specs: true\n'.replaceAll('\n','\n'));
  fs.writeFileSync(path.join(root,'openspec/changes/sample-change/tasks.md'),'- [x] Implement and verify.\n');
  const archive=JSON.parse(run(root,['instructions','archive','--change','sample-change','--json']).stdout);
  const hook=archive.lifecycle.before.find((a:any)=>a.id==='aimspec-reconcile-prd');expect(hook.instructions).toContain('Wait for the answer');expect(hook.instructions).toContain('aimspec review check');
  const apply=JSON.parse(run(root,['instructions','apply','--change','sample-change','--json']).stdout);expect(apply.lifecycle.completed.some((a:any)=>a.id==='aimspec-reconcile-prd')).toBe(true);
  fs.writeFileSync(path.join(root,'openspec/changes/sample-change/prd-review.json'),JSON.stringify({outcome:'no-impact',rationale:'The existing FR-1 summary covers the completed internal change.',sections:['FR-1'],inputs:[],consistency:'passed',clarification:{status:'not-needed',summary:'No affected product decision is ambiguous.'}}));
  fs.mkdirSync(path.join(root,'nested'));
  run(path.join(root,'nested'),['review','record','sample-change']);run(path.join(root,'nested'),['review','check','sample-change']);
  const bindingBefore=fs.readFileSync(path.join(root,'openspec/aimspec.json'),'utf8');
  const dry=run(root,['update','--dry-run','--json']);expect(()=>JSON.parse(dry.stdout)).not.toThrow();
  run(root,['update','--force']);expect(fs.readFileSync(path.join(root,'openspec/aimspec.json'),'utf8')).toBe(bindingBefore);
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
  expect(policy).toContain('raw archive');
  expect(fs.existsSync(path.join(root,'BACKLOG.json'))).toBe(false);
 });
 it('keeps missing-review rejection distinct from deliberately raw archive behavior',()=>{
  const root=fixture();run(root,['init','--tools','codex','--scope','project']);
  fs.mkdirSync(path.join(root,'docs'));fs.writeFileSync(path.join(root,'docs/PRD.md'),'# Product\nFR-1: A local demonstration.');run(root,['configure','--prd','docs/PRD.md']);
  run(root,['new','change','raw-boundary']);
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
  const template=fs.readFileSync(path.resolve('schemas/spec-driven/templates/spec.md'));
  expect(crypto.createHash('sha256').update(template).digest('hex')).toBe('1cccfb573f031c6352bed2a879b7035ff710bc909112fc23d10bdcfcdd8d4318');
  const root=fixture();run(root,['init','--tools','codex','--scope','project']);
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
 it('keeps explicit store configuration and receipts inside the selected store',()=>{
  const root=fixture();const store=path.join(root,'planning');
  run(root,['store','setup','team-planning','--path',store,'--no-init-git','--json']);
  run(root,['setup','--store','team-planning']);
  fs.mkdirSync(path.join(store,'docs'));fs.writeFileSync(path.join(store,'docs/PRD.md'),'# Product\nFR-1: Inspect a catalog.');
  run(root,['configure','--store','team-planning','--prd','docs/PRD.md']);
  run(root,['new','change','store-change','--store','team-planning']);
  const change=path.join(store,'openspec/changes/store-change');
  fs.writeFileSync(path.join(change,'tasks.md'),'- [x] Implement and verify.\n');
  fs.writeFileSync(path.join(change,'prd-review.json'),JSON.stringify({outcome:'no-impact',rationale:'The selected store PRD already covers the internal change.',sections:['FR-1'],inputs:[],consistency:'passed',clarification:{status:'not-needed',summary:'No affected product ambiguity remains.'}}));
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
 it('rejects inherited official-package updates, feedback and completion installation',()=>{
  const root=fixture();
  expect(run(root,['install'],false).stderr).toContain('upstream self-upgrade is disabled');
  expect(run(root,['completion','generate','bash'],false).stderr).toContain('not available');
  expect(run(root,['feedback','test'],false).stderr).toContain('upstream feedback submission is disabled');
 });
});
