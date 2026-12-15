# PRD reconciliation

Keep one readable product summary aligned with final authorized changes. Keep detailed scenarios, technical design, tasks and evidence in their existing OpenSpec documents. A PRD can be brief or extensive; there is no page cap.

## Archive policy

New AimSpec bindings enable `strictArchive`. Existing bindings without the key and explicit `false` use standard mode. Strict closure needs at least one tracked task, all tasks complete and a current review. Include a `verification` object in the existing assessment with `check` (executed command or observation), `result` ("passed") and `evidence` (observed result or reference to the supporting output). Bind relevant files. Never claim success for skipped material checks. One focused regression observation suffices for a small internal refactor. Use native `skip_specs: true` only when behavior is unchanged.

Record review before syncing a rename to capture the original text and scenarios. For a separate store keep store-relative `inputs` and repeat `--store <id> --project-input src/app.js tests/app.js` with the actual caller-relative files on review record/check, sync check and archive. AimSpec hashes only explicitly named project files and never copies their contents into the store.

## Lightweight closure verification

Before PRD recording or ordinary archive, select the review perspective with `aimspec specialists --stage verify --risk <risk>`. In existing native tasks or existing verification evidence, briefly link acceptance/scenario IDs to the executed command or observed check, result and material gap. A tiny change may need one concise line; do not create a parallel backlog or compulsory report.

- Match checks to changed behavior and risk, including relevant negative cases. For visible UI/copy bugs, consider a focused rendered/DOM regression and essential responsive observations; model tests or a no-overflow check alone do not establish rendered quality.
- Reuse executed evidence while its relevant inputs, scope and environment remain current; rerun affected checks after changes, failures or new risks rather than repeating a whole suite by ritual. Execute relevant checks, recording failures and unavailable tooling honestly. Keep affected material acceptance pending when it failed or was not checked. State other unperformed browser/device/accessibility/release checks as limits; browser emulation is not physical-device proof.
- Declare test dependencies, versions and runner/browser-install commands. Prefer pinned durable release sources over temporary package paths in reusable manifests; record the tested build/source identity.
- Save new screenshots/results in a unique per-change/run location, for example `openspec/changes/<change>/evidence/<unique-run-id>/`. Link it from existing tasks/evidence and retain earlier run files. Never overwrite historical evidence or recapture its identity as if it were a new observation.
- A role contract is guidance, not an independent worker. Record actual reviewer participation when policy requires it. These are ordinary agent-closure instructions; content freshness does not establish application testing. AimSpec separately verifies declared spec synchronization at its archive boundary.

## PRD reconciliation

1. Read the final change, relevant implementation/tests and every PRD bound in `openspec/aimspec.json`. An empty binding requires an owner decision, not an invented PRD.
2. Select the product perspective with `aimspec specialists --stage reconcile --risk <risk>`. Read its role contract and any bound local skill. Apply project authority and platform rules.
3. Update affected problem/users/journeys/functions/design/rules/scope/status at product level, or record specific reviewed no-impact. Preserve IDs and distinguish proposed, approved, implemented, verified and released behavior. Code is implementation evidence, not approval.
4. Ask the owner if affected PRD/feature intent is ambiguous or conflicting. Recommend an answer and alternatives where useful; use an interactive questionnaire when available. Wait before finalizing affected meaning or closing. Keep unresolved labels and record the answer/blocker in the existing change review. An assumed default, elapsed time or no-impact label cannot substitute for an answer. Independent work and clear editorial corrections may continue. Unrelated labeled open decisions need not be reopened unless this change depends on them.
5. Reread the whole PRD for coverage, contradictions, roles/platforms, terminology/IDs, design/rule alignment and status. Record `consistency: passed`, `fixed` or `blocked`. Do not rewrite other OpenSpec documents as part of this PRD review.
6. Author one `prd-review.json` in the active change. Include every relevant external implementation/test/evidence file in `inputs`; the change files, configured PRDs, configuration, installed policy assets and every enabled non-null local specialist skill file are bound automatically, including roles not selected by this change’s stage/topic. Missing or unsafe enabled bindings block record/check; disabled roles/routing add no skill files. Name any relevant skill references/scripts as inputs because they are not followed automatically. This configured identity does not prove skills were read or used. Use `clarification.status: not-needed`, `resolved` or `blocked`; resolved answers need a concise decision summary. Blocked records cannot become closure-ready.
7. Complete the final tasks, then run `aimspec review record <change>` and `aimspec review check <change>`. Carry the selected `--store` throughout. If content changes, reassess before recapturing. Archive only within the owner's authorized scope.

Example assessment (the agent writes this; the checker never invents it):

```json
{
  "outcome": "no-impact",
  "rationale": "The refactor preserves the checkout behavior already summarized by FR-12.",
  "sections": ["Functions: FR-12"],
  "inputs": ["src/checkout.ts", "test/checkout.test.ts"],
  "verification": {"check": "npm test -- checkout", "result": "passed", "evidence": "FR-12 totals and empty cart passed"},
  "consistency": "passed",
  "clarification": {"status": "not-needed", "summary": "No affected product decision is ambiguous."}
}
```

The checker verifies structure and named content identity. It cannot prove complete input selection, semantic correctness, owner approval, conversational compliance, test truth or release readiness. Hooks return agent instructions; they run no specialist process or prose generator. Manual filesystem moves and the upstream executable can bypass AimSpec; the public AimSpec archive command enforces declared spec delivery. Archived records retain historical input paths and are not live freshness receipts.

## Final guarded archive

After intelligent native sync, run `aimspec sync check <change> --json` with the selected `--store`. Stop on failure. Complete through `aimspec archive <change> --yes --skip-specs --json`, not a raw filesystem move; normal archive without skip-specs may apply native deltas first. The CLI always verifies declared operations before movement. No-validate and yes do not waive this. Inspect each dependent result and fail fast; a later passing command cannot erase an earlier sync error. No extra product document is needed. Strict mode checks recorded evidence and cannot certify actual test execution or semantic approval.
