# Upstream and maintenance

AimSpec is an independently maintained fork of [Fission-AI/OpenSpec](https://github.com/Fission-AI/OpenSpec).

- Base release: `v2.4.1`.
- Base commit: `288182470c89874d098609396b98ce129ff4d4ab`.
- Annotated tag object: `2b93533cb67f1e5370a353f8df524cbe57501794`.
- Upstream copyright: 2025 FISSION AI INC. Original contributors and Git history remain attributed.
- License: the upstream MIT text is retained unchanged in `LICENSE`; see `NOTICE` for AimSpec additions.

## Fork additions

AimSpec distributes a generic team-workflow bundle, an installer that preserves project settings, a PRD review/freshness checker, role contracts and configurable local skill bindings. The `aimspec` entry point uses the upstream CLI and standard artifact schema. Narrow mode-aware output changes make generated terminal instructions, successful status/instructions JSON and human workflow hints call `aimspec`; an inherited anonymization example uses a neutral home-path placeholder; workflow skill names remain `openspec-*`. Telemetry is disabled in the AimSpec entry point. The upstream self-upgrader is disabled there so it cannot replace this fork with the official package. Inherited upstream binary/npm release jobs are restricted to the official repository; AimSpec uses its own CI and GitHub tarball releases.

The framework includes no adopting project's PRD, product records, credentials, personal notes or installed third-party specialist libraries. Built-in role contracts are maintained here; projects choose and review their own extra skills.

AimSpec 0.2.0 adds AimSpec-only archive preflight and final freshness checks around the native archive operation. Store setup examples select the executable for the active mode. Additional routing, rename verification and receipt handling live in the AimSpec modules and team bundle. The native schema and upstream CLI remain unchanged.

The Nix flake provides `aimspec` as its package, overlay attribute and default app. It ships the bundled workflow and skips upstream completion generation, which is disabled in this preview. CI checks the version and initializes a temporary project with the packaged executable.

AimSpec combines inherited compatibility and package checks in one PR workflow. It also runs weekly and on merge groups for `codex/aimspec` and `main`. PRs use Intel macOS. Scheduled checks start on ARM with Intel fallback. The interactive Git test uses isolated environment variables, and the Windows all-tools fixture has a longer subprocess timeout within the existing test limit. Release tracking compares against the event base. A separate [runner retry workflow](.github/workflows/README.md#aimspec-runner-retries) handles confirmed GitHub-hosted runner shortages without changing the required checks.

## Updating the base

1. Keep an `upstream` remote pointing to the official repository and fetch the chosen release.
2. Review its license, dependencies, CLI/config/lifecycle contracts and generated workflows before merging.
3. Merge deliberately; preserve the documented AimSpec delta and each project's configuration.
4. Run build, TypeScript, lint, upstream compatibility checks and `test/aimspec` tests. Test the actual packed package in a clean project, including update/conflict behavior.
5. Update this base record and the changelog. Create an AimSpec version/tag and GitHub release after verification.

AimSpec versions are independent of upstream versions. Release tags use `aimspec-v<version>` so inherited upstream tags remain unchanged. This fork is not an official OpenSpec release and does not imply endorsement by FISSION AI INC. Its project policies guide agents; they are not autonomous reviewers or universal CLI gates.

## Source and package hygiene

AimSpec's current branch omits upstream planning archives, internal documentation/release skills, local development-container settings, old maintainer routing and superseded root notes. Public upstream history remains intact; these deletions do not rewrite that history. Source, tests and reference documentation/site fixtures needed by the inherited compatibility suite are retained.

`AGENTS.md` guides AimSpec maintainers; `CHANGELOG.md` records AimSpec releases. Neither is bundled or copied into adopting projects. The package includes the AimSpec launcher, compiled runtime/API declarations, schemas, generic workflow assets, installation guidance and license/provenance notices. Run `pnpm audit:package` after building to verify the package file allowlist and privacy/credential patterns. This scan is a guardrail, not proof that no secret can exist.

The upstream `prepare: node build.js` hook remains for source installation. npm 10 runs it during dry-run packing despite `--ignore-scripts`; the audit captures its output with `--foreground-scripts=false` so metadata stays valid JSON. Only that reviewed hook is allowed; custom prepare/prepack/postpack commands are rejected before auditing. Audit only this trusted framework checkout after source review; this command is not a sandbox for untrusted packages.

The 0.2.0 review fixes add sorted/deduplicated enabled skill-file hashes to AimSpec review receipt version 2. Older active receipts need semantic reassessment and recapture; archived history remains unchanged. Binding configuration remains version 1. Omitted role skill fields normalize to null in memory, matching documented instructions-only roles. These are identity/configuration corrections, not new archive gates or evidence that specialists actually executed.

The lightweight closure update extends the existing managed reconciliation action instead of changing the upstream core profile, schema or archive command. It asks for acceptance-to-executed-check review, relevant rendered regressions, reproducible tooling and run-specific evidence in existing native authority. Axi compatibility changes remain outside AimSpec.

The enforced-sync update adds a read-only AimSpec diagnostic and narrowly mode-guarded checks immediately before forward archive moves. Native discovery/parsing/application semantics are reused; no parallel requirements parser/schema is introduced. A name-scoped AimSpec generation adapter replaces only the known single/bulk archive move steps with the guarded CLI. Upstream template source/skill names and non-AimSpec executable behavior remain unchanged. Archive skip/validation flags cannot waive the AimSpec check. Manual filesystem operations are not prohibited; this is not a universal test/review gate.

AimSpec 0.2.1 adds project-only update routing and a workflow preview to the upstream update command. The fork ships no analytics key. Upstream transport tests use a synthetic environment value. Project skill ownership is checked against generated output and historical archive templates.
