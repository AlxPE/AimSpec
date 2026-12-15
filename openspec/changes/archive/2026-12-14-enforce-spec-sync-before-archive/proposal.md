# Proposal

## Why
An agent-managed merge failed before updating accepted specs, but a later successful command masked its failure and the change was archived. Enforce declared delta delivery at the AimSpec archive boundary instead of trusting prose or structural validation alone.

## What Changes
- Add a read-only `aimspec sync check <change>` diagnostic using native discovery/parsing/application semantics.
- Block AimSpec archive before movement if declared operations remain unapplied, including skip-specs/no-validate calls. Normal native archive can apply updates then verify them.
- Route generated AimSpec archive workflows through the guarded CLI rather than a bare filesystem move.
- Preserve native schema, one product PRD and upstream executable behavior; no new mandatory evidence artifact or application-test runner.

## Capabilities

### New Capabilities
- `aimspec-archive-sync`: verify native declared delta delivery before AimSpec archive.

### Modified Capabilities
- None. Native OpenSpec formats and the upstream executable retain their contract.

## Impact
AimSpec checker/CLI, narrowly mode-guarded archive boundaries, generated AimSpec command references, generic documentation and focused regressions. Existing project policies refresh through normal update. Arbitrary filesystem moves remain outside CLI enforcement. No publication or adopting-project changes.
