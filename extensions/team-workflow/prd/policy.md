# PRD reconciliation

Keep one readable product summary aligned with final authorized changes. Keep detailed scenarios, technical design, tasks and evidence in their existing OpenSpec documents. A PRD can be brief or extensive; there is no page cap.

1. Read the final change, relevant implementation/tests and every PRD bound in `openspec/aimspec.json`. An empty binding requires an owner decision, not an invented PRD.
2. Select the product perspective with `aimspec specialists --stage reconcile --risk <risk>`. Read its role contract and any bound local skill. Apply project authority and platform rules.
3. Update affected problem/users/journeys/functions/design/rules/scope/status at product level, or record specific reviewed no-impact. Preserve IDs and distinguish proposed, approved, implemented, verified and released behavior. Code is implementation evidence, not approval.
4. Ask the owner if affected PRD/feature intent is ambiguous or conflicting. Recommend an answer and alternatives where useful; use an interactive questionnaire when available. Wait before finalizing affected meaning or closing. Keep unresolved labels and record the answer/blocker in the existing change review. An assumed default, elapsed time or no-impact label cannot substitute for an answer. Independent work and clear editorial corrections may continue. Unrelated labeled open decisions need not be reopened unless this change depends on them.
5. Reread the whole PRD for coverage, contradictions, roles/platforms, terminology/IDs, design/rule alignment and status. Record `consistency: passed`, `fixed` or `blocked`. Do not rewrite other OpenSpec documents as part of this PRD review.
6. Author one `prd-review.json` in the active change. Include every relevant external implementation/test/evidence file in `inputs`; the change files, configured PRDs, configuration and installed policy assets are bound automatically. Use `clarification.status: not-needed`, `resolved` or `blocked`; resolved answers need a concise decision summary. Blocked records cannot become closure-ready.
7. Complete the final tasks, then run `aimspec review record <change>` and `aimspec review check <change>`. Carry the selected `--store` throughout. If content changes, reassess before recapturing. Archive only within the owner's authorized scope.

Example assessment (the agent writes this; the checker never invents it):

```json
{
  "outcome": "no-impact",
  "rationale": "The refactor preserves the checkout behavior already summarized by FR-12.",
  "sections": ["Functions: FR-12"],
  "inputs": ["src/checkout.ts", "test/checkout.test.ts"],
  "consistency": "passed",
  "clarification": {"status": "not-needed", "summary": "No affected product decision is ambiguous."}
}
```

The checker verifies structure and named content identity. It cannot prove complete input selection, semantic correctness, owner approval, conversational compliance, test truth or release readiness. Hooks return agent instructions; they run no specialist process or prose generator. Raw CLI/manual archives can bypass the agent process. Archived records retain historical input paths and are not live freshness receipts.
