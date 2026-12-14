# Contributing to AimSpec

Report bugs and discuss proposed changes in [AimSpec issues](https://github.com/AlxPE/AimSpec/issues). Use synthetic examples and remove private project data, credentials and personal information before sharing reports or traces.

Read AGENTS.md, UPSTREAM.md and docs/aimspec.md. Keep framework additions isolated and preserve upstream attribution. An ordinary contribution does not require merging new upstream commits; deliberate base upgrades need compatibility review and testing.

Install with `pnpm install --frozen-lockfile --ignore-scripts`, then run `node build.js`, `pnpm exec tsc --noEmit`, `pnpm lint`, `pnpm test` and `pnpm audit:package`. Describe changed behavior, validation and remaining limits in the pull request. Test actual packed releases in a disposable project before publishing.

Framework AGENTS.md and CHANGELOG.md are repository maintenance files. Do not copy them into adopting projects or include adopting-project documents in this repository.
