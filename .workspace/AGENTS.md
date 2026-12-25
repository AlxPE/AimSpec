# AimSpec workspace instructions

## Canonical location and ownership

This AimSpec folder under the personal Google Drive Products directory is the only working root for AimSpec source and supporting work. The owner explicitly requested this consolidation and boundary. Read framework/AGENTS.md before framework maintenance. Owner instructions take precedence.

## Directory boundaries

- framework/ is the canonical Git source repository. Keep its established source, build, tests, upstream history and package allowlist intact. Only reviewed framework code and generic documentation belong in its release package.
- support/audits/ preserves historical audit runs, synthetic adopting projects, isolation copies, packages and evidence. These are supporting records, not additional canonical framework sources or released behavior.
- support/packages/ holds retained local package archives outside the source working tree.
- support/consolidation/ records provenance, file identities, relocation and uncommitted-work reconciliation.
- New investigations, test projects, candidate checkouts, package audits, screenshots, reports, caches and scratch files must stay under support/ in this AimSpec root. Use a descriptive per-task subfolder. Put temporary output under support/tmp/ and set task-specific TMPDIR/TEMP/TMP and package-cache locations there when tools need them.
- Do not create sibling AimSpec-audits folders, project/test roots in Tech, folders in unrelated products, or external scratch directories for AimSpec work. Do not create compatibility copies or symlinks outside this root. Ask only if an external path is genuinely required and not already authorized.
- A real adopting product keeps its own installed dependency and product records in its own authorized root. That is not permission to create an external AimSpec test project.

## Preservation and reconciliation

Preserve originals and historical evidence. Record old-to-current locations in support/consolidation/ instead of rewriting historic logs or receipts. Repair active references and relocation-sensitive links with a recorded mapping. Hash-check moves and inspect every nested Git repository. Distinguish pre-existing work from edits made for the current task. Never discard, silently commit, or merge an old candidate into maintained code merely to clean a status report.

Google Drive writes, remote commits/pushes, publication and external sharing follow explicit owner authorization. This consolidation is authorized; no framework release or cross-project code integration is implied.

## Versioned governance and required handoff

This file is maintained in framework/.workspace/AGENTS.md and exposed here through an internal symlink, so there is one versioned editable copy. The layout guide and support rules follow the same pattern.

For every completed change, follow the mandatory MAIN branch status and commit/push/merge closure rules in framework/AGENTS.md. MAIN currently means the existing integration branch codex/aimspec. Show live local/remote IDs, ahead/behind, dirty/untracked files, pull-request/merge state, actual checks and any blockers or intentional local-only exclusions. Never hide an unfinished Git handoff. Keep the work and inspection inside AimSpec.
