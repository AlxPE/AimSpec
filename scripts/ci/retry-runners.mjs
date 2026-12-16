import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const unavailable = 'The job was not acquired by Runner of type hosted even after multiple attempts';
const fullCI = '.github/workflows/ci.yml';
const workflows = [fullCI, '.github/workflows/aimspec.yml'];

function api(path, method = 'GET') {
  const data = execFileSync('gh', ['api', '--method', method, path], { encoding: 'utf8' });
  return data && JSON.parse(data);
}

// An abandoned matrix makes these summary jobs fail too. Never classify a
// failure in a different step (e.g. uploading the record) as a capacity issue.
function failedSummary(job) {
  const failures = job.steps?.filter(step => step.conclusion === 'failure');
  return ['All checks passed', 'Test'].includes(job.name) && job.conclusion === 'failure' &&
    failures?.length === 1 && failures[0].name === 'Verify all checks passed';
}

export function retryRunners(repo, event, request = api) {
  if (!repo || event?.head_repository?.full_name !== repo || !workflows.includes(event.path) ||
      event.conclusion !== 'failure' || ![1, 2].includes(event.run_attempt) ||
      !Number.isSafeInteger(event.id)) return false;

  const base = `repos/${repo}`;
  const url = `${base}/actions/runs/${event.id}`;
  // Include earlier successful jobs on a partial rerun. Fail closed on a
  // truncated response, unknown result, manual cancellation or mixed failure.
  const { jobs, total_count } = request(`${url}/jobs?filter=latest&per_page=100`);
  if (total_count !== jobs.length) return false;
  let missed = 0;
  for (const job of jobs) {
    if (job.status !== 'completed') return false;
    if (['success', 'skipped'].includes(job.conclusion)) continue;
    if (event.path === fullCI && failedSummary(job)) continue;
    if (!['cancelled', 'failure'].includes(job.conclusion) || job.runner_id !== 0 ||
        job.steps?.length !== 0 || !Number.isSafeInteger(job.id)) return false;

    const annotations = request(`${base}/check-runs/${job.id}/annotations?per_page=100`);
    const errors = annotations.filter(a => a.annotation_level === 'failure');
    if (annotations.length >= 100 || errors.length !== 1 || errors[0].message !== unavailable) return false;
    missed++;
  }
  if (!missed) return false;

  // A manual retry may have started while this handler was queued.
  const current = request(url);
  if (current.status !== 'completed' || current.conclusion !== 'failure' ||
      current.run_attempt !== event.run_attempt || current.head_sha !== event.head_sha) return false;
  request(`${url}/rerun-failed-jobs`, 'POST');
  return true;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { workflow_run: run } = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
  const retried = retryRunners(process.env.GITHUB_REPOSITORY, run);
  console.log(retried ? `Requested attempt ${run.run_attempt + 1} for run ${run.id}.` :
    'No eligible runner shortage. Leaving the original result unchanged.');
}
