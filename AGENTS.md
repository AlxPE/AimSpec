# AimSpec maintainer instructions

Read README.md, UPSTREAM.md and docs/aimspec.md before substantive framework work. AimSpec is an independent MIT-licensed fork of OpenSpec; retain upstream attribution and record the base version/commit.

## Boundaries

- Keep adopting products' PRDs, code, credentials, customer records, personal notes and local machine paths out of this repository and release packages. Examples and fixtures must be synthetic.
- Resolve project/store configuration from the explicitly selected OpenSpec root. Never derive the adopting project from the installed framework's module directory.
- Keep standard OpenSpec artifacts and skill names compatible. Isolate new behavior under src/aimspec and extensions/team-workflow; make upstream changes narrowly and record them in UPSTREAM.md.
- The public executable is aimspec. Generated terminal references must use it. Upstream self-upgrade, feedback submission and shell completions are disabled in the preview until deliberately adapted.
- Specialists are configurable perspectives and vetted local skills. Do not download skills, launch agents or claim independent review solely because a role was selected.
- PRD reconciliation must preserve product authority/status and ask the owner about ambiguous affected meaning. Blocked clarification/consistency cannot become closure-ready. Hash checks do not prove semantic correctness or approval.
- Init/update must preflight conflicts, preserve unrelated configuration and user bindings, reject unsafe targets and remain idempotent. Do not add a silent overwrite shortcut.

## Maintainer workspace and output boundary

The maintained Git repository is the framework/ child of the owner's AimSpec workspace. Read ../AGENTS.md for the workspace boundary. All AimSpec-specific operational work stays inside that parent AimSpec root.

- Keep maintained runtime/source, required build scripts and inherited unit/compatibility tests here. Keep historical audits, extra adopter projects, candidate checkouts, package archives, reports and scratch output in ../support/; they are not production framework inputs.
- Do not create sibling audit roots, folders in Tech, unrelated product folders or scratch folders elsewhere. A real adopting product keeps its own authorized installed dependency; synthetic projects used to test AimSpec stay under ../support/tests/YYYY-MM-DD-test-name/.
- Before maintainer tests, create one run folder under ../support/tests/ named YYYY-MM-DD-test-name/. Keep all operational experiments and run-specific logs, reports, synthetic projects, candidates, package output and installation prefixes together there. Set TMPDIR, TEMP and TMP to its tmp/ child and package caches/XDG tool state to its cache/ child. Do not create shared undated scratch or test directories. Do not change the user's actual home or global skill/config directories. Preserve inherited tests' internal isolated-home behavior within that task's temporary root.
- Keep production package contents controlled by package.json files and scripts/audit-package.mjs. Never add ../support/ data, adopting-product content, personal paths or audit history to a release.
- After a verification task, retain concise results, important reports, relevant source/diffs and exact artifact identities. Remove reconstructible dependencies/caches, redundant installed copies and disposable fixtures after verification. Preserve unique unfinished code in a durable, clearly labeled local commit or recovery bundle before deleting its checkout. A preservation commit is not a merge, fix acceptance or release.
- At handoff inspect every involved Git repository and report local commit IDs, dirty/untracked files, pending integration and push status separately. Never claim everything is committed/fixed based only on the main repository's status.

## Verification

Use the pinned pnpm lockfile with dependency lifecycle scripts disabled during installation. Build before CLI tests:

```sh
pnpm install --frozen-lockfile --ignore-scripts
node build.js
pnpm exec tsc --noEmit
pnpm exec eslint src/
pnpm test
```

Run relevant test/aimspec cases while iterating, then the inherited compatibility suite at handoff. Before releasing, inspect npm pack contents and test the actual tarball in a clean disposable prefix/project, including update preservation, PRD receipt checks and explicit store selection. Verify license/notice assets and exclude adopting-project/personal material.

Publishing, tags and remote changes require task authorization. AimSpec releases currently use GitHub tarballs; npm registry publishing is intentionally blocked. Inherited upstream publishing jobs are restricted to the official repository. Update the changelog and provenance with each deliberate base upgrade.

## Mandatory change closure: MAIN branch status

Standing owner instruction: completed AimSpec changes are committed, pushed and merged into the designated integration branch when required checks permit. Normal Git delivery within this repository is authorized; releases, tags, unrelated repositories, history rewriting and bypassing checks are not implied.

- MAIN means the actual designated integration/default branch. It is currently `codex/aimspec` in this repository. Name the full branch explicitly. A branch literally named `main` must not be assumed equivalent, overwritten or merged merely because of its name.
- Finish through a reviewable task branch and pull request. Include relevant authorized commits, verify the remote branch after push, honor required checks/reviews, merge, and synchronize the local integration branch. Do not stop silently at a local commit or an open pull request. If a real blocker prevents completion, state it plainly.
- At the end of every change report: repository and MAIN ref; current local and live remote commit IDs; ahead/behind counts; tracked and untracked working-tree status; task commit(s), pull request and merged/pushed state; actual tests/checks and any failures, skips or reused evidence; unresolved task work and explicitly excluded local/private artifacts.
- Never claim all work is committed, merged, pushed or verified from a clean working tree alone. Verify each claim against the live authorized repository. Keep local commit, pushed branch, merged change and published release distinct. Disclose incomplete work immediately and retain failed checks.
- Scope this inspection to AimSpec. Do not inspect or modify another project merely to produce this handoff. Large/private local evidence archives remain under support/ and are explicitly disclosed as excluded from Git; maintain a sanitized versioned summary.

## Release gate

Use the native OpenSpec change and its verification evidence. Keep framework self-adoption deferred. Confirm the live fork with explicit repository arguments. Use patch releases for compatible fixes, minor releases for new capabilities and document breaking changes and migrations before shipping. Retain the previous published tag and package digest in the compatibility matrix.

After a clean build and full CI, pack with `npm pack --ignore-scripts --pack-destination <run-directory>`. Run `node scripts/release-gate.mjs <tarball> <previous-tag>`. Resolve any failure before proceeding. Independently inspect the source diff and exact tarball for private content, including examples and generated assets. Keep review evidence in the dated support run. Pattern checks alone cannot establish privacy.

On clean merged MAIN with green CI, use `node scripts/publish-release.mjs <tarball> <previous-tag> <reviewed-sha256> <review-reference>`. Verify the remote tag, download the release and compare hashes. Repeat clean install and upgrade checks. Record the result and retain exact package identity. Never replace a published asset.
