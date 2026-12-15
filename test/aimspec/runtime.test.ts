import { describe, it, expect, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { installAimSpec } from '../../src/aimspec/install.js';
import { configurePrds, readAimSpecConfig } from '../../src/aimspec/configuration.js';
import { selectSpecialists } from '../../src/aimspec/specialists.js';
import { aimSpecReferences } from '../../src/aimspec/references.js';

const helperUrl = pathToFileURL(path.resolve('extensions/team-workflow/prd/check.mjs')).href;
const { recordReview, checkReview } = await import(helperUrl);
const roots: string[] = [];
const binding='openspec/aimspec.json';
const receipt='openspec/changes/example/prd-review.json';
function fixture(yml=false) {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'aimspec-runtime-')); roots.push(root);
  const write=(name:string,content:string) => {fs.mkdirSync(path.dirname(path.join(root,name)),{recursive:true});fs.writeFileSync(path.join(root,name),content);};
  const read=(name:string) => fs.readFileSync(path.join(root,name),'utf8');
  if(yml) write('openspec/config.yml','schema: spec-driven\n'.replace('\n','\n'));
  installAimSpec(root);
  write('docs/PRD.md','# Product\nFR-12: Complete a checkout.\n');
  write('src/checkout.ts','export const version=1;\n');
  write('openspec/changes/example/tasks.md','- [x] Implement and verify.\n');
  write('openspec/changes/example/.openspec.yaml','schema: spec-driven\ncreated: 2026-01-01\nskip_specs: true\n');
  const assessment={verification:{check:'Run fixture checks',result:'passed',evidence:'Expected output matched'},outcome:'no-impact',rationale:'The existing FR-12 summary covers the authorized change.',sections:['Functions: FR-12'],inputs:['src/checkout.ts'],consistency:'passed',clarification:{status:'not-needed',summary:'No affected product decision is ambiguous.'}};
  write(receipt,JSON.stringify(assessment));
  const update=(edit:(config:any)=>void) => {const config=JSON.parse(read(binding)); edit(config);write(binding,JSON.stringify(config));};
  return {root,write,read,update,assessment};
}
afterEach(()=>{for(const root of roots.splice(0))fs.rmSync(root,{recursive:true,force:true});delete process.env.AIMSPEC_MODE;});

describe('portable AimSpec bindings and perspectives',()=>{
  it('selects the relevant built-in lens without pretending an external skill was used',()=>{
    const f=fixture(); const result=selectSpecialists(f.root,'apply','medium');
    expect(result.roles.map(r=>r.id)).toEqual(['engineering']);
    expect(result.roles[0].skill).toBeNull(); expect(result.roles[0].instructions).toContain('Engineering perspective');
    expect(result.independentReviewRequired).toBe(false);
  });
  it('reports high-risk independent review without spawning reviewers',()=>{
    const f=fixture();const result=selectSpecialists(f.root,'apply','high');
    expect(result.roles.map(r=>r.id)).toEqual(['engineering','review']);expect(result.independentReviewRequired).toBe(true);
    f.update(c=>{c.specialists.roles.review.enabled=false;});
    expect(()=>selectSpecialists(f.root,'apply','high')).toThrow(/requires a review role/);
  });
  it('supports disabled routing and explicit custom stage/topic bindings',()=>{
    const f=fixture();f.update(c=>{c.specialists.enabled=false;});expect(selectSpecialists(f.root,'apply').roles).toEqual([]);
    f.write('.agents/skills/database/SKILL.md','# Local database skill');
    f.update(c=>{c.specialists.enabled=true;c.specialists.roles.database={skill:'.agents/skills/database/SKILL.md',stages:['apply'],topics:['database'],required:true};});
    expect(selectSpecialists(f.root,'apply','medium','database migration').roles.map(r=>r.id)).toContain('database');
    expect(selectSpecialists(f.root,'apply','medium','layout').roles.map(r=>r.id)).not.toContain('database');
  });
  it('rejects missing required or unsafe skills without installing anything',()=>{
    const f=fixture();f.update(c=>{c.specialists.roles.engineering.required=true;});expect(()=>selectSpecialists(f.root,'apply')).toThrow(/requires a local skill/);
    f.update(c=>{c.specialists.roles.engineering.skill='../outside.md';});expect(()=>selectSpecialists(f.root,'apply')).toThrow(/leaves/);
    f.update(c=>{c.specialists.roles.engineering.skill='missing/SKILL.md';});expect(()=>selectSpecialists(f.root,'apply')).toThrow();
    expect(fs.existsSync(path.join(f.root,'missing'))).toBe(false);
  });
  it('accepts instructions-only roles without rewriting their omitted skill binding',()=>{
    const f=fixture();f.update(c=>{c.specialists.roles.database={stages:['apply'],topics:['database'],instructions:'Review transaction and migration safety.'};});
    const before=f.read(binding);const role=selectSpecialists(f.root,'apply','medium','database').roles.find(r=>r.id==='database');
    expect(role?.skill).toBeNull();expect(role?.instructions).toContain('migration safety');
    expect(selectSpecialists(f.root,'apply','medium','layout').roles.map(r=>r.id)).not.toContain('database');
    expect(f.read(binding)).toBe(before);
    f.update(c=>{c.specialists.roles.database.required=true;});
    expect(()=>selectSpecialists(f.root,'apply','medium','database')).toThrow(/requires a local skill/);
  });
  it.each([false,0,{},[]])('rejects an invalid explicit skill binding: %j',skill=>{
    const f=fixture();f.update(c=>{c.specialists.roles.engineering.skill=skill;});
    expect(()=>readAimSpecConfig(f.root)).toThrow(/Invalid specialist role/);
  });
  it('binds existing PRDs and preserves custom settings, rejecting linked output files',()=>{
    const f=fixture();f.update(c=>{c.teamSetting='keep';});configurePrds(f.root,['docs/PRD.md']);
    expect(JSON.parse(f.read(binding)).teamSetting).toBe('keep');
    expect(()=>configurePrds(f.root,['docs/missing.md'])).toThrow();
    expect(()=>configurePrds(f.root,['../outside.md'])).toThrow(/leaves/);
    const alias=path.join(f.root,'binding-alias.json');fs.linkSync(path.join(f.root,binding),alias);
    expect(()=>configurePrds(f.root,['docs/PRD.md'])).toThrow(/single-link/);
  });
  it('rejects malformed role and risk configuration',()=>{
    const f=fixture();f.update(c=>{c.specialists.roles.engineering.stages=['invented'];});expect(()=>readAimSpecConfig(f.root)).toThrow(/Invalid specialist/);
    f.update(c=>{c.specialists.roles.engineering.stages=['apply'];c.specialists.independentReviewRisks=['unknown'];});expect(()=>readAimSpecConfig(f.root)).toThrow(/risk/);
  });
  it('rewrites executable commands and flags while keeping paths/skill names',()=>{
    process.env.AIMSPEC_MODE='1';
    expect(aimSpecReferences('openspec --version; openspec --help; openspec list --json')).toBe('aimspec --version; aimspec --help; aimspec list --json');
    expect(aimSpecReferences('openspec/config.yaml openspec-propose @fission-ai/openspec')).toBe('openspec/config.yaml openspec-propose @fission-ai/openspec');
  });
});

describe('content-bound PRD reconciliation',()=>{
  it('requires an owner-selected PRD rather than fabricating one',()=>{
    const f=fixture();expect(()=>recordReview(f.root,'example')).toThrow(/Choose existing PRDs/);
    expect(JSON.parse(f.read(binding)).prd.documents).toEqual([]);
  });
  it('strict verification is mandatory, bound and deduplicated',()=>{
    const f=fixture();configurePrds(f.root,['docs/PRD.md']);
    for(const verification of [undefined,{}, {...f.assessment.verification,result:'failed'}, {...f.assessment.verification,evidence:'  '}]){
      f.write(receipt,JSON.stringify({...f.assessment,verification}));
      expect(()=>recordReview(f.root,'example')).toThrow(/verification/i);
    }
    f.write(receipt,JSON.stringify(f.assessment));
    const r=recordReview(f.root,'example');
    expect(r.changeInputs.map((file:{path:string})=>file.path)).toContain('openspec/changes/example/tasks.md');
    expect([...r.changeInputs,...r.policy].every(file=>!file.path.includes('\\'))).toBe(true);
    expect(new Set(r.policy.map((x:{path:string})=>x.path)).size).toBe(r.policy.length);
    r.verification.evidence='Changed observation'; f.write(receipt,JSON.stringify(r));
    expect(()=>checkReview(f.root,'example')).toThrow(/assessment changed/);
  });
  it('records no-impact and checks read-only against the selected root',()=>{
    const f=fixture();configurePrds(f.root,['docs/PRD.md']);const original=f.read('docs/PRD.md');
    recordReview(f.root,'example');const before=f.read(receipt);expect(checkReview(f.root,'example').outcome).toBe('no-impact');
    expect(f.read(receipt)).toBe(before);expect(f.read('docs/PRD.md')).toBe(original);
  });
  it('supports config.yml-only roots',()=>{
    const f=fixture(true);configurePrds(f.root,['docs/PRD.md']);recordReview(f.root,'example');expect(checkReview(f.root,'example').change).toBe('example');
    expect(fs.existsSync(path.join(f.root,'openspec/config.yaml'))).toBe(false);
  });
  it('binds a selected custom policy as well as the installed bundle',()=>{
    const f=fixture();f.write('policies/prd.md','Custom team policy.');f.update(c=>{c.prd.policy='policies/prd.md';});configurePrds(f.root,['docs/PRD.md']);recordReview(f.root,'example');
    f.write('policies/prd.md','Changed policy.');expect(()=>checkReview(f.root,'example')).toThrow(/Stale/);
  });
  it.each(['docs/PRD.md','src/checkout.ts','openspec/changes/example/tasks.md','openspec/extensions/aimspec/specialists/routing-policy.md'])('rejects stale named content: %s',file=>{
    const f=fixture();configurePrds(f.root,['docs/PRD.md']);recordReview(f.root,'example');f.write(file,'Changed after review.');expect(()=>checkReview(f.root,'example')).toThrow(/Stale/);
  });
  it('automatically tracks every enabled skill, including roles excluded by stage or topic',()=>{
    const f=fixture();f.write('.agents/skills/database/SKILL.md','# Local database policy');
    f.update(c=>{c.specialists.roles.database={skill:'.agents/skills/database/SKILL.md',stages:['design'],topics:['database']};});
    configurePrds(f.root,['docs/PRD.md']);
    expect(selectSpecialists(f.root,'reconcile','medium','layout').roles.map(r=>r.id)).not.toContain('database');
    const record=recordReview(f.root,'example');expect(record.version).toBe(2);
    expect(record.skillInputs.map(f=>f.path)).toEqual(['.agents/skills/database/SKILL.md']);
    const before=f.read(receipt);f.write('.agents/skills/database/SKILL.md','# Changed local policy');
    expect(()=>checkReview(f.root,'example')).toThrow(/Stale PRD review \(skillInputs\)/);
    expect(f.read(receipt)).toBe(before);
  });
  it('sorts and deduplicates normalized skill paths independently of role order',()=>{
    const f=fixture();f.write('skills/a.md','A policy');f.write('skills/z.md','Z policy');
    f.update(c=>{c.specialists.roles.engineering.skill='skills/z.md';c.specialists.roles.review.skill='./skills/a.md';c.specialists.roles.product.skill='skills/a.md';});
    configurePrds(f.root,['docs/PRD.md']);const first=recordReview(f.root,'example').skillInputs;
    expect(first.map(f=>f.path)).toEqual(['skills/a.md','skills/z.md']);
    f.update(c=>{c.specialists.roles=Object.fromEntries(Object.entries(c.specialists.roles).reverse());});
    expect(recordReview(f.root,'example').skillInputs).toEqual(first);
  });
  it.each(['role','routing'])('ignores missing skill paths when %s is disabled',disabled=>{
    const f=fixture();f.update(c=>{c.specialists.roles.engineering.skill='missing/SKILL.md';if(disabled==='role')c.specialists.roles.engineering.enabled=false;else c.specialists.enabled=false;});
    configurePrds(f.root,['docs/PRD.md']);expect(recordReview(f.root,'example').skillInputs).toEqual([]);
    expect(checkReview(f.root,'example').skillInputs).toEqual([]);
  });
  it('rejects missing, unbounded and escaping enabled skills without changing records or PRDs',()=>{
    const f=fixture();const outside=fixture();f.write('skills/local.md','Local policy');
    f.update(c=>{c.specialists.roles.engineering.skill='skills/local.md';});configurePrds(f.root,['docs/PRD.md']);recordReview(f.root,'example');
    const before=f.read(receipt);const prd=f.read('docs/PRD.md');
    fs.unlinkSync(path.join(f.root,'skills/local.md'));
    expect(()=>checkReview(f.root,'example')).toThrow(/Cannot read enabled specialist skill/);
    expect(()=>recordReview(f.root,'example')).toThrow(/Cannot read enabled specialist skill/);
    f.write('skills/local.md','x'.repeat(10*1024*1024+1));expect(()=>checkReview(f.root,'example')).toThrow(/bounded review file/);
    fs.unlinkSync(path.join(f.root,'skills/local.md'));fs.symlinkSync(path.join(outside.root,'docs/PRD.md'),path.join(f.root,'skills/local.md'));
    expect(()=>checkReview(f.root,'example')).toThrow(/Symlink leaves/);
    expect(f.read(receipt)).toBe(before);expect(f.read('docs/PRD.md')).toBe(prd);
  });
  it('requires deliberate reassessment of older receipts without changing archived history',()=>{
    const f=fixture();configurePrds(f.root,['docs/PRD.md']);const old=recordReview(f.root,'example');old.version=1;delete old.skillInputs;f.write(receipt,JSON.stringify(old));
    const before=f.read(receipt);expect(()=>checkReview(f.root,'example')).toThrow(/reassess and record again/);expect(f.read(receipt)).toBe(before);
    expect(recordReview(f.root,'example').version).toBe(2);
  });
  it('rejects blocked/missing consistency or clarification until the owner question is resolved',()=>{
    const f=fixture();configurePrds(f.root,['docs/PRD.md']);
    f.write(receipt,JSON.stringify({...f.assessment,clarification:{status:'blocked',summary:'Owner decision still needed.'}}));expect(()=>recordReview(f.root,'example')).toThrow(/ask the owner/);
    f.write(receipt,JSON.stringify({...f.assessment,consistency:'blocked'}));expect(()=>recordReview(f.root,'example')).toThrow(/Consistency/);
    f.write(receipt,JSON.stringify({...f.assessment,clarification:{status:'resolved',summary:'Owner selected email confirmation for the affected journey.'}}));expect(recordReview(f.root,'example').clarification.status).toBe('resolved');
  });
  it('rejects symlink escapes and hard-linked receipts without outside writes',()=>{
    const f=fixture();configurePrds(f.root,['docs/PRD.md']);const other=fixture();
    fs.unlinkSync(path.join(f.root,'docs/PRD.md'));fs.symlinkSync(path.join(other.root,'docs/PRD.md'),path.join(f.root,'docs/PRD.md'));expect(()=>recordReview(f.root,'example')).toThrow(/Symlink leaves/);
    fs.unlinkSync(path.join(f.root,'docs/PRD.md'));f.write('docs/PRD.md','Restored PRD');
    const before=other.read(receipt);fs.unlinkSync(path.join(f.root,receipt));fs.linkSync(path.join(other.root,receipt),path.join(f.root,receipt));
    expect(()=>recordReview(f.root,'example')).toThrow(/single-link/);expect(other.read(receipt)).toBe(before);
  });
  it('binds the agent assessment and rejects archive/traversal names',()=>{
    const f=fixture();configurePrds(f.root,['docs/PRD.md']);recordReview(f.root,'example');const r=JSON.parse(f.read(receipt));r.rationale='A different assessment needing a new review.';f.write(receipt,JSON.stringify(r));
    expect(()=>checkReview(f.root,'example')).toThrow(/assessment changed/);expect(()=>recordReview(f.root,'../example')).toThrow();expect(()=>checkReview(f.root,'archive')).toThrow();
  });
});
