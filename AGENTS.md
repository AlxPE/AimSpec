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
