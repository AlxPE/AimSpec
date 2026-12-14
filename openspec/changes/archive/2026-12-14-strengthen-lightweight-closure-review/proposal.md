# Proposal

## Why

External validation of the published preview confirmed PRD/native-spec preservation but exposed a gap between a green model suite and delivered UI behavior. The default core profile has no separate Verify skill. Improve normal closure guidance without changing the upstream profile, schema or low-level archive contract.

## What Changes

- Extend the existing apply-completed/archive-before reconciliation action with a short acceptance-to-executed-check review.
- Keep the check map, outcomes and gaps in native tasks or already existing evidence; retain one product PRD and native detailed requirements.
- Ask for behavior/risk-appropriate rendered regressions and reproducible test tooling when relevant, and unique per-change/run evidence paths.
- Preserve explicit boundaries: perspectives are not workers, freshness is not semantic approval, raw archive remains a low-level bypass.

## Capabilities

### New Capabilities
- `aimspec-closure-review`: default lifecycle guidance for proportional verification before PRD reconciliation and archive.

### Modified Capabilities
- None. Standard OpenSpec workflow profiles, schemas and archive behavior remain intact.

## Impact

Generic AimSpec team-workflow policy and role guidance, installation/configuration documentation, and focused core-profile/merge/negative-control tests. Axi compatibility belongs to a separately reviewed adapter patch. Published releases, prior pilot evidence and adopting projects are unchanged.
