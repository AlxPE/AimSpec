import { afterEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { captureRenameBodies, checkSpecSync, assertSpecSync, SpecSyncError } from '../../src/aimspec/spec-sync.js';
import { buildUpdatedSpec, findSpecUpdates } from '../../src/core/specs-apply.js';

const roots: string[] = [];
function put(file: string, value: string) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, value); }
function block(name: string, value = name) { return `### Requirement: ${name}\nThe system SHALL support ${value}.\n\n#### Scenario: Available\n- **WHEN** requested\n- **THEN** it is available\n`; }
function main(...blocks: string[]) { return '# Demo\n\n## Purpose\nA synthetic capability used to test native synchronization.\n\n## Requirements\n\n' + blocks.join('\n'); }
function fixture(delta?: string, accepted?: string, capability = 'demo') {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aimspec-sync-')); roots.push(root);
  const change = path.join(root, 'openspec/changes/demo-change'); fs.mkdirSync(change, { recursive: true });
  put(path.join(root, 'openspec/config.yaml'), 'schema: spec-driven\n');
  const target = path.join(root, 'openspec/specs', capability, 'spec.md');
  const source = path.join(change, 'specs', capability, 'spec.md');
  if (delta !== undefined) put(source, delta);
  if (accepted !== undefined) put(target, accepted);
  return { root, change, target, source };
}
afterEach(() => { for (const root of roots.splice(0)) fs.rmSync(root, { recursive: true, force: true }); });

describe('read-only native spec synchronization', () => {
  it('finds a missed sync with stale and missing capabilities without changing bytes', async () => {
    const f = fixture('## MODIFIED Requirements\n' + block('Existing', 'new behavior'), main(block('Existing', 'old behavior')));
    put(path.join(f.change, 'specs/missing/spec.md'), '## ADDED Requirements\n' + block('Missing'));
    const before = [fs.readFileSync(f.source), fs.readFileSync(f.target)];
    const result = await checkSpecSync(f.root, 'demo-change');
    expect(result.status).toBe('pending'); expect(result.issues.map(issue => issue.capability)).toEqual(['demo', 'missing']);
    expect(fs.readFileSync(f.source)).toEqual(before[0]); expect(fs.readFileSync(f.target)).toEqual(before[1]);
    await expect(assertSpecSync(f.root, 'demo-change')).rejects.toBeInstanceOf(SpecSyncError);
  });
  it('accepts fully applied native additions, modifications, removals and renames', async () => {
    const delta = '## RENAMED Requirements\n- FROM: `### Requirement: Old`\n- TO: `### Requirement: New`\n\n## REMOVED Requirements\n- `### Requirement: Gone`\n\n## MODIFIED Requirements\n' + block('Changed', 'new behavior') + '\n## ADDED Requirements\n' + block('Added');
    const f = fixture(delta, main(block('Old'), block('Gone'), block('Changed', 'old behavior')));
    const [update] = await findSpecUpdates(f.change, path.join(f.root, 'openspec/specs'));
    const beforeRename = await captureRenameBodies(f.root, 'demo-change');
    const built = await buildUpdatedSpec(update, 'demo-change', { silent: true });
    expect(built.counts).toEqual({ added: 1, modified: 1, removed: 1, renamed: 1 });
    fs.writeFileSync(f.target, built.rebuilt);
    expect((await checkSpecSync(f.root, 'demo-change', beforeRename)).status).toBe('synchronized');
  });
  it('detects partial MODIFIED delivery and missing ADDED main specs', async () => {
    const f = fixture('## MODIFIED Requirements\n' + block('First', 'new') + '\n' + block('Second', 'new'), main(block('First', 'new'), block('Second', 'old')));
    expect((await checkSpecSync(f.root, 'demo-change')).status).toBe('pending');
    fs.writeFileSync(f.source, '## ADDED Requirements\n' + block('Third')); fs.unlinkSync(f.target);
    expect((await checkSpecSync(f.root, 'demo-change')).status).toBe('pending');
  });
  it.each([
    ['missing', 'missing declared scenario(s): "Guard against false credit"'],
    ['changed', 'changed scenario body/bodies: "Guard against false credit"'],
    ['extra', 'additional accepted scenario(s): "Unapproved scenario"'],
    ['prose', 'requirement text or formatting differs'],
  ])('identifies %s ADDED delivery differences without changing bytes or accepting the collision', async (kind, diagnostic) => {
    const scenario = '\n#### Scenario: Guard against false credit\n- **WHEN** unfinished work is cancelled\n- **THEN** it is not counted as completed\n';
    const expected = block('Reverse a withdrawal') + scenario;
    let accepted = expected;
    if (kind === 'missing') accepted = block('Reverse a withdrawal');
    if (kind === 'changed') accepted = expected.replace('not counted as completed', 'counted as completed');
    if (kind === 'extra') accepted += '\n#### Scenario: Unapproved scenario\n- **WHEN** requested\n- **THEN** credit is granted\n';
    if (kind === 'prose') accepted = expected.replace('SHALL support', 'SHALL always support');
    const f = fixture('## ADDED Requirements\n' + expected, main(accepted));
    const before = [fs.readFileSync(f.source), fs.readFileSync(f.target)];
    const result = await checkSpecSync(f.root, 'demo-change');
    expect(result.status).toBe('invalid');
    expect(result.issues[0].code).toBe('sync_unverifiable_delta');
    expect(result.issues[0].message).toContain('Reverse a withdrawal');
    expect(result.issues[0].message).toContain(diagnostic);
    expect(fs.readFileSync(f.source)).toEqual(before[0]);
    expect(fs.readFileSync(f.target)).toEqual(before[1]);
    fs.writeFileSync(f.target, main(expected).replaceAll('\n', '\r\n'));
    expect((await checkSpecSync(f.root, 'demo-change')).status).toBe('synchronized');
  });
  it('preserves already synchronized CRLF and unrelated formatting', async () => {
    const f = fixture('## MODIFIED Requirements\n' + block('Existing'), main(block('Existing')).replaceAll('\n', '\r\n') + '\r\n\r\n');
    const before = fs.readFileSync(f.target);
    expect((await checkSpecSync(f.root, 'demo-change')).status).toBe('synchronized');
    expect(fs.readFileSync(f.target)).toEqual(before);
  });
  it('requires native authorization for absent REMOVED-only targets and deletion for retirement', async () => {
    const f = fixture('## REMOVED Requirements\n- `### Requirement: Gone`\n');
    expect((await checkSpecSync(f.root, 'demo-change')).status).toBe('pending');
    put(path.join(f.change, '.openspec.yaml'), 'schema: spec-driven\nretire_capabilities: true\n');
    expect((await checkSpecSync(f.root, 'demo-change')).status).toBe('synchronized');
    put(f.target, main());
    expect((await checkSpecSync(f.root, 'demo-change')).issues[0].code).toBe('sync_retirement_pending');
  });
  it.each([
    '## ADDED Requirements\n### Requirement:\nMalformed\n',
    '## RENAMED Requirements\n- FROM: `### Requirement: Old`\n',
    '## MODIFIED Requirements\n' + block('Unknown'),
    '## ADDDED Requirements\n' + block('Lost'),
  ])('fails closed on malformed or inapplicable native deltas', async delta => {
    const f = fixture(delta, main(block('Existing')));
    expect((await checkSpecSync(f.root, 'demo-change')).status).toBe('invalid');
  });
  it('supports nested capabilities and documentation-only changes', async () => {
    const f = fixture('## ADDED Requirements\n' + block('Nested'), main(block('Nested')), 'area/nested');
    expect((await checkSpecSync(f.root, 'demo-change')).capabilities).toEqual(['area/nested']);
    fs.rmSync(path.join(f.change, 'specs'), { recursive: true });
    expect((await checkSpecSync(f.root, 'demo-change')).status).toBe('synchronized');
  });
  it('rejects traversal, missing changes and source or target symlink escapes', async () => {
    const f = fixture('## ADDED Requirements\n' + block('Existing'), main(block('Existing')));
    for (const name of ['../demo-change', '..\\demo-change', 'absent', 'archive']) expect((await checkSpecSync(f.root, name)).status).toBe('invalid');
    const outside = fixture(); put(path.join(outside.root, 'external.md'), main(block('Existing')));
    fs.unlinkSync(f.target); fs.symlinkSync(path.join(outside.root, 'external.md'), f.target);
    expect((await checkSpecSync(f.root, 'demo-change')).status).toBe('invalid');
    fs.unlinkSync(f.target); put(f.target, main(block('Existing')));
    fs.unlinkSync(f.source); fs.symlinkSync(path.join(outside.root, 'external.md'), f.source);
    expect((await checkSpecSync(f.root, 'demo-change')).status).toBe('invalid');
  });
  it('accepts project-contained main capability and source file links', async () => {
    const f = fixture('## ADDED Requirements\n' + block('Existing'), main(block('Existing')));
    const documents = path.join(f.root, 'documents'); fs.mkdirSync(documents);
    fs.renameSync(path.dirname(f.target), path.join(documents, 'demo'));
    fs.symlinkSync(path.join(documents, 'demo'), path.dirname(f.target), process.platform === 'win32' ? 'junction' : 'dir');
    const source = fs.readFileSync(f.source); fs.unlinkSync(f.source);
    put(path.join(documents, 'delta.md'), source.toString()); fs.symlinkSync(path.join(documents, 'delta.md'), f.source);
    expect((await checkSpecSync(f.root, 'demo-change')).status).toBe('synchronized');
  });
  it('rejects hidden linked delta directories and mixed valid/malformed headers', async () => {
    const f = fixture('## ADDED Requirements\n' + block('Existing') + '\n### Requirement:\nignored\n', main(block('Existing')));
    expect((await checkSpecSync(f.root, 'demo-change')).status).toBe('invalid');
    fs.rmSync(path.join(f.change, 'specs'), { recursive: true });
    const directory = path.join(f.root, 'linked-deltas'); fs.mkdirSync(directory); put(path.join(directory, 'spec.md'), '## ADDED Requirements\n' + block('Linked'));
    fs.mkdirSync(path.join(f.change, 'specs')); fs.symlinkSync(directory, path.join(f.change, 'specs/linked'), process.platform === 'win32' ? 'junction' : 'dir');
    expect((await checkSpecSync(f.root, 'demo-change')).status).toBe('invalid');
  });
  it('rejects native-inapplicable self-renames without changing any bytes', async () => {
    const f = fixture('## RENAMED Requirements\n- FROM: `### Requirement: A`\n- TO: `### Requirement: A`\n', main(block('A')));
    const sourceBefore = fs.readFileSync(f.source); const targetBefore = fs.readFileSync(f.target);
    const [update] = await findSpecUpdates(f.change, path.join(f.root, 'openspec/specs'));
    await expect(buildUpdatedSpec(update, 'demo-change', { silent: true })).rejects.toThrow('target already exists');
    const result = await checkSpecSync(f.root, 'demo-change');
    expect(result.status).toBe('invalid'); expect(result.issues[0].code).toBe('sync_unverifiable_delta');
    expect(fs.readFileSync(f.source)).toEqual(sourceBefore); expect(fs.readFileSync(f.target)).toEqual(targetBefore);
  });
  it.each([
    ['A', 'B', 'B', 'C'], ['A', 'B', 'B', 'A'],
  ])('accepts delivered native rename chains and cycles', async (a, b, c, d) => {
    const delta = `## RENAMED Requirements\n- FROM: \`### Requirement: ${a}\`\n- TO: \`### Requirement: ${b}\`\n- FROM: \`### Requirement: ${c}\`\n- TO: \`### Requirement: ${d}\`\n`;
    const f = fixture(delta, main(block('A')));
    const [update] = await findSpecUpdates(f.change, path.join(f.root, 'openspec/specs'));
    const beforeRename = await captureRenameBodies(f.root, 'demo-change');
    const built = await buildUpdatedSpec(update, 'demo-change', { silent: true }); fs.writeFileSync(f.target, built.rebuilt);
    expect((await checkSpecSync(f.root, 'demo-change', beforeRename)).status).toBe('synchronized');
  });
  it('accepts authorized native rename then removal retirement', async () => {
    const f = fixture('## RENAMED Requirements\n- FROM: `### Requirement: A`\n- TO: `### Requirement: B`\n\n## REMOVED Requirements\n- `### Requirement: B`\n');
    put(path.join(f.change, '.openspec.yaml'), 'schema: spec-driven\nretire_capabilities: true\n');
    expect((await checkSpecSync(f.root, 'demo-change')).status).toBe('synchronized');
  });
});
