## Context
The existing CLI guard correctly rejected all 22 invalid closure attempts. Guidance and diagnostics, rather than archive enforcement, need correction.

## Decisions
Use the existing name-scoped AimSpec archive adapter to replace task/confirmation steps in both generated integrations. Read the selected root binding; strict zero/incomplete tasks cannot be confirmed away, while false/absent remains standard mode. Review recording captures content identity and does not certify task completion.

Enrich only the native exact ADDED collision error using native requirement/scenario readers. Keep the original error/status and read-only behavior; diagnostic failure preserves the original failure. Compare names and scenario bodies, and retain full-block equality as the delivery requirement.

README differentiates unreleased source from the documented tagged release, without inventing a release or changing the version.

## Validation
Regression tests cover generated single/bulk skills/commands, unchanged upstream generation, missing/changed/additional scenarios, prose-only differences, CRLF and unchanged input bytes. Fresh CPO and CTO retests use an exact packed candidate. Run build, typecheck, lint, package audit and inherited compatibility tests; retain failed attempts and fix material findings before delivery.

## Risks
Template drift must fail closed. Diagnostics cannot determine user intent or prove semantic review. No new platform-specific path behavior is introduced; inherited cross-platform CI remains applicable.
