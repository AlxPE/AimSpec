# Upstream and maintenance

AimSpec is an independently maintained fork of [Fission-AI/OpenSpec](https://github.com/Fission-AI/OpenSpec).

- Base release: `v2.4.1`.
- Base commit: `288182470c89874d098609396b98ce129ff4d4ab`.
- Annotated tag object: `2b93533cb67f1e5370a353f8df524cbe57501794`.
- Upstream copyright: 2025 FISSION AI INC. Original contributors and Git history remain attributed.
- License: the upstream MIT text is retained unchanged in `LICENSE`; see `NOTICE` for AimSpec additions.

## Fork additions

AimSpec distributes a generic team-workflow bundle, an installer that preserves project settings, a PRD review/freshness checker, role contracts and configurable local skill bindings. The `aimspec` entry point uses the upstream CLI and standard artifact schema. Narrow rendering changes make generated terminal instructions call `aimspec`; workflow skill names remain `openspec-*`. Telemetry is disabled in the AimSpec entry point. The upstream self-upgrader is disabled there so it cannot replace this fork with the official package. Inherited upstream binary/npm release jobs are restricted to the official repository; AimSpec uses its own CI and GitHub tarball releases.

The framework includes no adopting project's PRD, product records, credentials, personal notes or installed third-party specialist libraries. Built-in role contracts are maintained here; projects choose and review their own extra skills.

## Updating the base

1. Keep an `upstream` remote pointing to the official repository and fetch the chosen release.
2. Review its license, dependencies, CLI/config/lifecycle contracts and generated workflows before merging.
3. Merge deliberately; preserve the documented AimSpec delta and each project's configuration.
4. Run build, TypeScript, lint, upstream compatibility checks and `test/aimspec` tests. Test the actual packed package in a clean project, including update/conflict behavior.
5. Update this base record and the changelog. Create an AimSpec version/tag and GitHub release after verification.

AimSpec versions are independent of upstream versions. Release tags use `aimspec-v<version>` so inherited upstream tags remain unchanged. This fork is not an official OpenSpec release and does not imply endorsement by FISSION AI INC. Its project policies guide agents; they are not autonomous reviewers or universal CLI gates.
