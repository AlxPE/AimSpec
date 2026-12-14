import fs from 'node:fs';
import { localFile, readAimSpecConfig, STAGES, type Stage } from './configuration.js';

const defaults: Record<string, Stage[]> = {
  product: ['explore', 'propose', 'specs', 'reconcile'],
  engineering: ['design', 'apply'],
  review: ['verify', 'archive'],
};

export function selectSpecialists(root: string, stage: string, risk = 'medium', topic = '') {
  if (!STAGES.includes(stage as Stage) || !['low', 'medium', 'high'].includes(risk)) throw new Error('Choose a supported stage and low, medium or high risk.');
  const config = readAimSpecConfig(root);
  if (!config.specialists.enabled) return { stage, risk, enabled: false, roles: [], independentReviewRequired: false };
  const independent = (config.specialists.independentReviewRisks ?? ['high']).includes(risk);
  const selected = [];
  for (const [id, role] of Object.entries(config.specialists.roles)) {
    if (role.enabled === false) continue;
    const stages = role.stages ?? defaults[id];
    if (!stages) throw new Error(`Custom role ${id} must declare stages.`);
    const reviewRequired = independent && id === 'review';
    if (!reviewRequired && (!stages.includes(stage as Stage) || (role.topics?.length && !role.topics.some(t => topic.toLowerCase().includes(t.toLowerCase()))))) continue;
    if (role.skill === null && role.required) throw new Error(`Role ${id} requires a local skill binding; ask the owner to configure it.`);
    if (role.skill !== null) localFile(root, role.skill);
    const builtinPath = `openspec/extensions/aimspec/specialists/roles/${id}.md`;
    let contract = role.instructions;
    let contractPath: string | null = null;
    if (!contract && defaults[id]) {
      contract = fs.readFileSync(localFile(root, builtinPath), 'utf8');
      contractPath = builtinPath;
    }
    if (!contract && role.skill === null) throw new Error(`Custom role ${id} needs instructions or a local skill.`);
    selected.push({ id, skill: role.skill, contractPath, instructions: contract ?? 'Read the configured local skill after reviewing its provenance and access.', mode: 'perspective', independentReviewRequired: reviewRequired });
  }
  if (independent && !selected.some(r => r.id === 'review')) throw new Error('This risk requires a review role; enable/configure it or ask the owner to revise the policy.');
  return { stage, risk, enabled: true, roles: selected, independentReviewRequired: independent };
}
