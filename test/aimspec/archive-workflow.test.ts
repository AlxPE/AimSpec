import { describe, it, expect, afterEach } from 'vitest';
import { aimSpecArchiveInstructions } from '../../src/aimspec/archive-workflow.js';
import { getSkillTemplates, generateSkillContent, getCommandContents } from '../../src/core/shared/skill-generation.js';

const original = process.env.AIMSPEC_MODE;
afterEach(() => { if (original === undefined) delete process.env.AIMSPEC_MODE; else process.env.AIMSPEC_MODE = original; });
describe('guarded archive integrations', () => {
  it('routes both selected skills and slash commands through CLI without bare moves', () => {
    process.env.AIMSPEC_MODE = '1';
    for (const { template } of getSkillTemplates(['archive', 'bulk-archive'])) {
      const text = generateSkillContent(template, 'test');
      expect(text).toContain('aimspec sync check');
      expect(text).toContain('aimspec archive "<change-name>" --yes --skip-specs --json');
      expect(text).not.toContain('mv "<changeRoot>"');
      expect(text).toContain('preserving --store');
      expect(text).toContain('fail fast');
      expect(text).not.toContain('offer only "Archive without syncing"');
      expect(text).not.toContain('they are intentionally left unsynced');
      expect(text).not.toContain('without treating the archive itself as skipped');
      expect(text).not.toContain('**Specs:** Sync skipped');
      expect(text).not.toContain('"Archive without syncing" or "Archive now"');
      expect(text).not.toContain('skip sync and its verification');
    }
    for (const { body } of getCommandContents(['archive', 'bulk-archive'])) {
      expect(body).toContain('aimspec sync check');
      expect(body).not.toContain('mv "<changeRoot>"');
    }
  });
  it('makes strict task blockers explicit in generated skills and slash commands while preserving standard mode', () => {
    process.env.AIMSPEC_MODE = '1';
    const outputs = [
      ...getSkillTemplates(['archive', 'bulk-archive']).map(({ template }) => generateSkillContent(template, 'test')),
      ...getCommandContents(['archive', 'bulk-archive']).map(({ body }) => body),
    ];
    expect(outputs).toHaveLength(4);
    for (const text of outputs) {
      expect(text).toContain('nonempty, fully completed tracked task checklist');
      expect(text).toContain('User confirmation cannot waive strict blockers');
      expect(text).toContain('recording alone does not establish task completion');
      expect(text).not.toContain('**If `totalTasks` is zero:** Proceed without a task-related warning.');
      expect(text).not.toContain("Don't block archive on warnings - just inform and confirm");
      expect(text).not.toContain('If there are incomplete changes, make clear they\'ll be archived with warnings.');
      expect(text).toMatch(/[Ss]tandard mode only/);
      expect(text).toMatch(/strictArchive(?: is)? false or absent/);
    }
  });
  it('preserves pre-write native specs-rule snapshots in both bulk integrations', () => {
    process.env.AIMSPEC_MODE = '1';
    const outputs = [
      ...getSkillTemplates(['bulk-archive']).map(({ template }) => generateSkillContent(template, 'test')),
      ...getCommandContents(['bulk-archive']).map(({ body }) => body),
    ];
    expect(outputs).toHaveLength(2);
    for (const text of outputs) {
      const fetch = text.indexOf('Before step 8 writes the first main spec');
      expect(fetch).toBeGreaterThan(text.indexOf('7. **Confirm the eligible batch**'));
      expect(fetch).toBeLessThan(text.indexOf('8. **Execute archive for each confirmed change**'));
      expect(text).toContain('aimspec instructions specs --change "<name>" --json');
      expect(text).toContain('Obtain all snapshots before the first write or move.');
      expect(text).toContain('If any lookup exits non-zero or returns invalid artifact-instruction JSON');
      expect(text).toContain('stop the whole batch before');
    }
  });
  it('leaves upstream and unrelated text untouched', () => {
    process.env.AIMSPEC_MODE = '0';
    for (const { template } of getSkillTemplates(['archive', 'bulk-archive'])) {
      expect(aimSpecArchiveInstructions(template.instructions, template.name)).toBe(template.instructions);
      expect(generateSkillContent(template, 'test')).toContain('mv "<changeRoot>"');
    }
    process.env.AIMSPEC_MODE = '1';
    expect(aimSpecArchiveInstructions('5. **Perform the archive** arbitrary user context', 'explore')).toContain('arbitrary user context');
  });
  it('fails closed when the pinned archive template no longer matches', () => {
    process.env.AIMSPEC_MODE = '1';
    expect(() => aimSpecArchiveInstructions('unexpected template', 'archive')).toThrow('template changed');
    expect(() => aimSpecArchiveInstructions('unexpected template', 'bulk-archive')).toThrow('template changed');
  });
});
