# Configure AimSpec

AimSpec is a preview fork based on OpenSpec v2.4.1. Install a tagged GitHub release, then initialize in an existing project directory:

```sh
aimspec init --tools codex --scope project
aimspec configure --prd docs/PRD.md
```

Use an existing project-relative PRD path. For a new product, agree the brief and have the agent draft its PRD before binding it. Initial setup creates no product requirements. Other upstream tool IDs can be selected instead of Codex. Keep `openspec-*` skill names; their terminal commands use `aimspec`.

## What is installed

| Path | Purpose |
| --- | --- |
| `openspec/config.yaml` (or existing `.yml`) | Existing schema/context/rules plus namespaced AimSpec context and lifecycle wiring |
| `openspec/aimspec.json` | Editable PRD paths, role bindings and review-risk settings |
| `openspec/extensions/aimspec/` | Versioned generic policies, role contracts, checker and installation manifest |
| `.agents/skills/openspec-*/` | Standard selected upstream workflow skills, with AimSpec executable references |
| `openspec/changes/<change>/prd-review.json` | Agent-authored assessment plus captured content identity |

Product PRDs and actual specialist skills stay in the adopting project. AimSpec does not install external skill libraries or add project instructions to `AGENTS.md`.

## Ordinary closure verification

The default core profile keeps the upstream Verify skill optional. AimSpec's existing completion/archive lifecycle action still requests a brief acceptance-to-executed-check review before PRD recording: select the review perspective and link native acceptance/scenarios to commands or observations, outcomes and material gaps in existing tasks or verification evidence. Tiny changes may use one line. Reuse still-current executed evidence; rerun affected checks when inputs, scope, environment, failures or new risks justify it. No extra backlog, mandatory full team, custom requirements schema or universal test technology is added.

For relevant UI/copy bugs, use focused rendered/DOM regressions and essential responsive checks; green model tests do not demonstrate rendered quality. Declare runner/browser dependencies and install commands. Use durable pinned framework/test sources rather than temporary paths in reusable manifests. Put screenshots/results in fresh per-change/run locations and link them from the existing authority; keep previous evidence intact.

## Strict archive (0.2.0)

Fresh AimSpec bindings set `"strictArchive": true` in `openspec/aimspec.json`. Updates preserve existing bindings. A missing key on an older binding means standard mode. Set the boolean to `false` to opt out. Reassess active reviews after changing policy. No change to archived history is required.

Generated single and bulk archive guidance checks strict mode before offering task-warning confirmation. Strict zero-task or incomplete-task changes remain active; user confirmation cannot waive them. Review recording captures identity and can succeed before task completion, but that receipt does not establish archive readiness. Finish the checklist, reassess the review and record it again before strict closure. Standard mode retains task confirmation and optional reviews. A present assessment must be valid and current in either mode. A blocked assessment keeps the change open.

Strict archive requires a nonempty completed tracked checklist and a current review with consistency passed or fixed, clarification resolved or unnecessary, and an executed passing check. Add this entry to the existing `prd-review.json` before recording it.

```json
{"verification": {"check": "npm test -- catalog", "result": "passed", "evidence": "FR-2 empty and filtered views passed"}}
```

Use the complete example in the installed `prd/policy.md`. A failure or material untested case keeps the change open. The CLI checks reported evidence and file freshness. It cannot establish actual execution, user approval or test quality. `--yes`, `--skip-specs` and `--no-validate` preserve strict requirements. A behavior-preserving refactor may use `skip_specs: true` in `.openspec.yaml`, a short proposal and design, one tracked regression task and one no-impact review. Declared spec synchronization is separately enforced by AimSpec archive before movement. Failed or unexecuted material acceptance must remain honestly pending, with unavailable checks and other limits recorded.

## Enforced specification synchronization

Before a manual rename, record review with the original requirement still present. AimSpec compares its body and scenarios under the new title. If already renamed without a baseline, restore the original before recording, or explicitly review the complete destination in MODIFIED. Native archive from the untouched original captures the body automatically.

After an agent-managed sync, `aimspec sync check my-change --json` checks the active native deltas against accepted specs without changing them. Missing, stale, partial, invalid or unsafe declared operations fail with actionable diagnostics. Normal `aimspec archive my-change --yes` can apply deltas using the native engine, then verifies the result before archive. For an already-synced change, `aimspec archive my-change --yes --skip-specs` skips merging but still verifies delivery. Preserve the selected `--store` on every command.

Neither `--yes` nor `--no-validate` waives synchronization. A valid documentation-only change has no extra sync document requirement. Existing native formats and the upstream executable remain unchanged. This checks declared native operation results, not unrecorded product scope, application behavior, PRD prose quality or owner approval.

Generated AimSpec single/bulk archive integrations finish through the guarded command instead of a raw move. They stop on failed dependent operations and must not report completion from the last successful shell command after an earlier failure. In a batch, sync/archive each change in the authorized order; excluded but unapplied deltas cannot be silently treated as complete. Resolve authorized scope or leave that change active.

The CLI checks its actual current archive destination/collision; report its returned name/path. Arbitrary manual filesystem moves can bypass executable checks. Use the project upgrade procedure below. For a new capability, replace the native TBD Purpose in the accepted specification before strict validation.

## PRD bindings

The default `prd.documents` list is empty. `aimspec configure --prd <path> [more-paths...]` validates existing files inside the selected project, then replaces that list while retaining the rest of the binding. It creates no PRD. Multiple documents can include a main product summary and an explicitly selected AI-feature PRD.

At completion the agent updates affected product-level summaries or records specific no-impact, keeps deeper detail in its existing authority, and briefly checks the whole PRD for consistency. If affected requirements or feature intent are ambiguous, it asks the owner and waits before finalizing or closing. Unrelated labeled decisions remain open until a change depends on them. There is no fixed page limit.

Read the installed `prd/policy.md` for the assessment format. A record must include `outcome`, `rationale`, reviewed `sections`, external `inputs`, `consistency` (`passed` or `fixed`) and `clarification` (`not-needed` or `resolved`, with a summary). Blocked consistency/clarification fails. Mark final tasks complete before capturing:

```sh
aimspec review record my-change
aimspec review check my-change
```

Checks bind configured PRDs, policy/config/assets, all change files, every enabled non-null local specialist skill binding and named external inputs. They establish content identity, not semantic truth, full input selection, actual owner approval or test/release readiness. Changed content requires semantic reassessment before recapture. Review records now use AimSpec receipt version 2 so older checkers cannot silently omit skill identity. After updating the CLI and project policies, reassess each affected older active review and record it once again; do not rewrite PRDs or archived historical receipts just to migrate the record. Archived records preserve their original paths as historical evidence; checks operate on active changes.

## Specialist bindings

Edit `openspec/aimspec.json`. Built-in contracts supply lightweight product, engineering and review perspectives. An omitted `skill` is treated as `null` in memory, so instructions-only custom roles need no placeholder field. `skill: null` uses that contract; a configured skill must be a project-relative file that has been reviewed for provenance/license, dependencies, permissions and side effects.

```json
{
  "version": 1,
  "strictArchive": true,
  "prd": {
    "documents": ["docs/PRD.md"],
    "policy": "openspec/extensions/aimspec/prd/policy.md"
  },
  "specialists": {
    "enabled": true,
    "independentReviewRisks": ["high"],
    "roles": {
      "product": {"skill": null},
      "engineering": {"skill": ".agents/skills/team-engineering/SKILL.md"},
      "review": {"skill": null},
      "database": {
        "skill": ".agents/skills/team-database/SKILL.md",
        "stages": ["design", "apply", "verify"],
        "topics": ["database", "migration"],
        "required": true
      }
    }
  }
}
```

An instructions-only role can omit `skill`:

```json
{"stages":["apply"],"topics":["database"],"instructions":"Review transaction and migration safety."}
```

Example skill paths must exist before selecting those roles. Custom roles declare `stages` and either a local skill or `instructions`; optional `topics` further limit selection. `required: true` rejects a missing/null skill when selected. Set a role's `enabled: false` to disable it, or `specialists.enabled: false` to disable routing. High-risk work requires a review role by default; disabling that role produces a setup error rather than silently waiving review. Risk thresholds are project policy and can be configured deliberately.

Review record/check snapshots the file contents of every enabled non-null local skill binding, even if this change's stage/topic does not select that role. Paths are normalized, sorted and deduplicated. Missing, unsafe, unreadable or oversized enabled bindings stop review record/check; disable an unused role or restore its reviewed local file. Disabled routing and disabled roles add no skill-file snapshots. Built-in and instructions-only null bindings add no external file; `required: true` is still checked when selecting a role.

This conservative configured-skill identity does not prove those skills were selected, read or used. References/scripts/dependencies mentioned inside a skill are not followed automatically; include relevant files used during the change in the review's named `inputs`.

```sh
aimspec specialists --stage apply --risk medium --topic database --json
```

Group stages with the same risk and topic using `aimspec specialists --stage explore,propose,apply,verify --json`. The result provides a routing map and each selected contract once. Refresh after a binding, topic, store or risk change.

Stages: `explore`, `propose`, `specs`, `design`, `apply`, `verify`, `reconcile`, `archive`. Product defaults cover explore/propose/specs/reconcile; engineering covers design/apply; review covers verify/archive and risks requiring independent review. Risk values: low, medium, high.

Selection returns instructions and paths. The agent must read and actually use them. One coordinating agent is the default; separate reviewer agents require authorization under the project's adopted policy. The command does not launch agents, install skills or prove independence.

## Updates and existing projects

Pin the tagged GitHub tarball in the project and verify its SHA256. Keep the original dependency lockfile and a recoverable project checkpoint. Supported project-scope paths to 0.2.1 are 0.1.0, 0.1.1, 0.1.2 and 0.2.0, directly or sequentially. Use the project’s local executable.

1. Run `aimspec version` and `aimspec update --dry-run --json`. Review native changes and the workflow section. Older manifests report an unrecorded version. Confirm the previous dependency from the lockfile.
2. Run `aimspec update` and repeat the preview. Expect no further project changes. Inspect the diff, run `aimspec doctor` and `aimspec validate --all --strict`. For a separate store use `aimspec setup --store <id> --dry-run` and then the same command without the preview flag.
3. Keep the binding and user-authored records. The schema stays at 1. The installation manifest records the target version and managed hashes. A changed policy can make prior receipts stale. Reassess affected work before recording a new review. Preserve historical evidence.

A conflict means stop and inspect the reported file. If an older instruction block was edited, preserve its contents and reconcile it manually before retrying. Forced updates also honor this ownership check. Retain custom content outside generated folders, restore the original generated files from your checkpoint and retry. Restore missing bindings or documents from their authoritative copy. A recognized partial bundle can resume by repeating the command. For damaged files, permission failures or interrupted native skill replacement, inspect the diff and restore affected managed paths first. Use the matching backup and lockfile for rollback. Global skills and arbitrary custom templates require separate handling.

The normal upstream CLI also supports tool/global skill configuration. AimSpec defaults to project scope for team reproducibility. Do not use the official upstream self-upgrader for this fork; install the next AimSpec release from its GitHub release page. Shell-completion generation/installation and upstream feedback submission are disabled in this preview because those inherited commands target the official executable/repository. Report issues in the AimSpec repository. Some inherited diagnostics still use OpenSpec terminology; the supported quick-start and generated JSON/skill instructions use the AimSpec executable.

## Separate OpenSpec stores

Root resolution follows upstream project/store selection, never the globally installed package directory. Installing integrations in a pointer project does not silently change its external store. Configure that store explicitly:

```sh
aimspec setup --store team-planning
aimspec configure --store team-planning --prd docs/PRD.md
aimspec specialists --store team-planning --stage reconcile --risk medium
aimspec review check my-change --store team-planning
```

Keep the selected `--store` flag on follow-up commands. Files and bindings resolve inside that selected root. Cross-root escapes are rejected. To verify live code without copying it, explicitly supply files relative to the command directory. The paths must stay inside it. Use the same directory and selection each time. A store receipt cannot authorize reading files outside the store by itself. Only paths and content hashes go into the receipt.

```sh
aimspec review record my-change --store team-planning --project-input src/app.js test/app.js
aimspec review check my-change --store team-planning --project-input src/app.js test/app.js
aimspec sync check my-change --store team-planning --project-input src/app.js test/app.js
aimspec archive my-change --yes --skip-specs --store team-planning --project-input src/app.js test/app.js
```

## Enforcement boundaries

Lifecycle hooks guide PRD reconciliation, testing and specialist selection; they run no background PRD writer or specialist process. The AimSpec CLI separately enforces declared native spec synchronization before archive. It is not a universal application-test or semantic-review gate. Manual filesystem moves and the upstream executable can bypass AimSpec enforcement. Use actual review/test evidence and project CI/release policy for broader guarantees.

## Maintainers

Use Node.js 22.20.0+ and the pinned pnpm lockfile. Install with `pnpm install --frozen-lockfile --ignore-scripts`, then run `node build.js`, TypeScript, lint and relevant tests. Before tagging a release, test `npm pack` output in a clean directory. See `UPSTREAM.md` for base updates and licensing.
