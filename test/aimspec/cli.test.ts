import { describe,it,expect,afterEach } from 'vitest';
import fs from 'node:fs';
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
