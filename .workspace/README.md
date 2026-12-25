# AimSpec maintainer workspace

One workspace contains maintained framework source and separately retained operational support. The workspace root exposes this versioned file, its AGENTS.md and the support rules through internal symlinks. Edit their canonical copies in framework/.workspace/.

| Workspace path | Role | Git/package boundary |
| --- | --- | --- |
| framework/ | Canonical AimSpec source, build and required tests | Maintained Git repository; package allowlist controls distribution |
| support/tests/YYYY-MM-DD-test-name/ | One dated folder per experiment, test or audit; includes its evidence, fixtures, tmp/ and cache/ | Local supporting evidence |
| support/archives/ | Verified compressed historical source/evidence | Local archives, excluded from source/release |
| support/packages/ | Deduplicated exact package bytes and identities | Local archives, excluded from source/release |
| support/consolidation/ | Private provenance, relocation and raw verification records | Local supporting records |
| support/preserved-work/ | Recovery-tested archived work | Local supporting records |

Run framework commands from framework/. Keep all new AimSpec test projects, audits, candidates and scratch work in support/tests/YYYY-MM-DD-test-name/ within this workspace. Follow framework/AGENTS.md for the mandatory live MAIN status and Git delivery handoff. MAIN is currently codex/aimspec, the repository's existing integration/default branch.

The versioned CONSOLIDATION.md beside this file records a sanitized verification summary. Raw logs, machine-specific manifests and binary archives stay on the owner's Drive; a source merge does not upload those records. Existing adopting products retain their own separately installed dependencies.
