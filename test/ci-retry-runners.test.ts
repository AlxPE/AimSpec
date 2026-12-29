import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { parse } from 'yaml';
// @ts-expect-error standalone helper runs without installing dependencies
import { retryRunners } from '../scripts/ci/retry-runners.mjs';

const repo = 'owner/example';
const run = {
  id: 42, head_repository: { full_name: repo }, head_sha: 'a'.repeat(40),
  path: '.github/workflows/ci.yml', run_attempt: 1, status: 'completed', conclusion: 'failure',
};
const url = `repos/${repo}/actions/runs/42`;
const missed = {
  id: 1, name: 'Test (macos-bash)', runner_id: 0, status: 'completed', conclusion: 'cancelled', steps: [],
};
const summary = {
  id: 3, name: 'All checks passed', status: 'completed', conclusion: 'failure',
  steps: [{ name: 'Verify all checks passed', conclusion: 'failure' }],
};
const error = {
  annotation_level: 'failure', message: 'The job was not acquired by Runner of type hosted even after multiple attempts',
};

function simulate({
  event = run, current = event, jobs = [missed] as unknown[], annotations = [error], total = jobs.length,
} = {}) {
  const request = vi.fn((path: string, method = 'GET') => {
    if (method === 'POST') return;
    if (path === url) return current;
    if (path === url + '/jobs?filter=latest&per_page=100') return { jobs, total_count: total };
    if (path.match(/^repos\/owner\/example\/check-runs\/[12]\/annotations\?per_page=100$/)) return annotations;
    throw Error('Unexpected API request ' + path);
  });
  const retried = retryRunners(repo, event, request);
  const writes = request.mock.calls.filter(([, method]) => method === 'POST');
  expect(writes).toEqual(retried ? [[url + '/rerun-failed-jobs', 'POST']] : []);
  return retried;
}

describe('GitHub hosted runner capacity', () => {
  it.each([1, 2])('requests only failed jobs once after attempt %i', run_attempt => {
    expect(simulate({
      event: { ...run, run_attempt },
      jobs: [
        missed, { ...missed, id: 2 }, summary, { ...summary, name: 'Test' },
        { status: 'completed', conclusion: 'success' }, { status: 'completed', conclusion: 'skipped' },
      ],
      annotations: [error, { annotation_level: 'warning', message: 'Capacity constraints' }],
    })).toBe(true);
  });

  it('also handles the AimSpec workflow without treating failures there as summaries', () => {
    const event = { ...run, path: '.github/workflows/aimspec.yml' };
    expect(simulate({ event })).toBe(true);
    expect(simulate({ event, jobs: [missed, summary] })).toBe(false);
  });

  it.each([
    { run_attempt: 3 }, { run_attempt: 4 }, { conclusion: 'cancelled' }, { conclusion: 'success' },
    { head_repository: { full_name: 'fork/example' } }, { path: '.github/workflows/other.yml' },
  ])('rejects an ineligible event %j before any API call', override => {
    const request = vi.fn();
    expect(retryRunners(repo, { ...run, ...override }, request)).toBe(false);
    expect(request).not.toHaveBeenCalled();
  });

  it('does not retry a failed test, failed upload, manual cancellation or ambiguous result', () => {
    for (const other of [
      { ...missed, runner_id: 17, conclusion: 'failure', steps: [{ name: 'Test', conclusion: 'failure' }] },
      { ...missed, steps: [{ name: 'Checkout', conclusion: 'cancelled' }] },
      { ...missed, runner_id: 5 }, { ...missed, conclusion: 'timed_out' },
      { ...summary, steps: [{ name: 'Upload the record', conclusion: 'failure' }] },
      { ...missed, status: 'queued' },
    ]) expect(simulate({ jobs: [missed, other] })).toBe(false);
    expect(simulate({ jobs: [summary] })).toBe(false);
    expect(simulate({ annotations: [] })).toBe(false);
    expect(simulate({ annotations: [{ ...error, message: 'Cancelled by user' }] })).toBe(false);
    expect(simulate({ annotations: [error, error] })).toBe(false);
    expect(simulate({ total: 101 })).toBe(false);
    expect(simulate({ current: { ...run, run_attempt: 2 } })).toBe(false);
    expect(simulate({ current: { ...run, status: 'queued' } })).toBe(false);
    expect(() => retryRunners(repo, run, () => { throw Error('API unavailable'); })).toThrow('API unavailable');
  });
});

describe('CI triggers and privileges', () => {
  const workflow = (name: string) => parse(readFileSync(`.github/workflows/${name}.yml`, 'utf8'));
  const ci = workflow('ci');
  const retry = workflow('retry-runners');

  it('keeps code, manual and weekly checks, including every platform', () => {
    expect(ci.on.schedule).toEqual([{ cron: '23 7 * * 2' }]);
    expect(ci.on).toHaveProperty('workflow_dispatch');
    expect(ci.on).toHaveProperty('pull_request');
    expect(ci.on.merge_group.branches).toEqual(['main', 'codex/aimspec']);
    const platforms = ci.jobs.test_matrix.strategy.matrix.include.map((entry: { os: string }) => entry.os);
    expect(platforms).toEqual(expect.arrayContaining(['macos-latest', 'ubuntu-latest', 'windows-latest']));
    expect(ci.jobs['validate-changesets'].env.BASE_SHA).toContain('github.event.pull_request.base.sha');
    expect(JSON.stringify(ci.jobs['validate-changesets'])).not.toContain('origin/main');
    expect(workflow('aimspec').on.push.branches).toContain('codex/aimspec');
  });

  it('has one PR suite and retains package and Windows coverage', () => {
    expect(workflow('aimspec').on).not.toHaveProperty('pull_request');
    const job = ci.jobs.test_matrix;
    const entries = job.strategy.matrix.include;
    expect(entries.filter((e: any) => e.package_check).map((e: any) => e.node)).toEqual(['22.20.0', '24']);
    expect(entries).toContainEqual(expect.objectContaining({ os: 'windows-latest', node: '24', suite: 'test/aimspec' }));
    expect(job.steps.find((s: any) => s.name === 'Run tests').run).toContain('matrix.suite');
    const pack = job.steps.find((s: any) => s.if === 'matrix.package_check');
    for (const command of ['node scripts/aimspec-version.mjs', 'pnpm audit:package', 'npm pack --ignore-scripts', 'node scripts/release-gate.mjs']) {
      expect(pack.run).toContain(command);
    }
    const runner = job['runs-on'];
    expect(runner).toContain("matrix.os == 'macos-latest'");
    expect(runner).toContain("github.event_name == 'pull_request'");
    expect(runner).toContain("github.run_attempt != 2");
    expect(runner).toContain("github.run_attempt == 2");
    const mac = entries.filter((entry: any) => entry.os === 'macos-latest');
    expect(mac).toHaveLength(1);
    expect(mac[0]).toMatchObject({ node: '22.20.0', label: 'macos-bash' });
    expect(mac[0]).not.toHaveProperty('shard');
    expect(mac[0]).not.toHaveProperty('suite');
    const weekly = ci.jobs['weekly-macos-intel'];
    expect(weekly.if).toBe("github.event_name == 'schedule'");
    expect(weekly['runs-on']).toBe('macos-15-intel');
    expect(weekly.steps.map((step: any) => step.run)).toContain('pnpm test');
    expect(ci.jobs['required-checks'].needs).toContain('weekly-macos-intel');
    expect(runner).toContain("'macos-15-intel' || matrix.os");
  });

  it('isolates write permission and checks out only the trusted default-branch helper', () => {
    expect(retry.on).toEqual({ workflow_run: { workflows: ['CI', 'AimSpec CI'], types: ['completed'] } });
    expect(retry.permissions).toEqual({});
    const job = retry.jobs.retry;
    expect(job.if).toContain('run_attempt < 3');
    expect(job.permissions).toEqual({ actions: 'write', checks: 'read', contents: 'read' });
    expect(job.steps).toHaveLength(2);
    expect(job.steps[0].uses).toMatch(/^actions\/checkout@[a-f0-9]{40}$/);
    expect(job.steps[0].with).toMatchObject({
      ref: '${{ github.sha }}', 'persist-credentials': false, 'sparse-checkout': '/scripts/ci/retry-runners.mjs',
    });
    expect(job.steps[1].run).toBe('node scripts/ci/retry-runners.mjs');
  });
});
