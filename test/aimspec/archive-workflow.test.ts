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
