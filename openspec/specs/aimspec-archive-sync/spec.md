# aimspec-archive-sync Specification

## Purpose

Keep completed changes and accepted detailed specifications consistent by verifying declared native operations before AimSpec archives a change.

## Requirements

### Requirement: Users can check synchronization without changing files
AimSpec SHALL provide a read-only check of an active change's declared native spec operations against the selected project's accepted specs, using native application semantics and actionable results.

#### Scenario: Missing or stale delivered behavior
- **WHEN** an added requirement is missing or a modified block differs from the declared delta
- **THEN** the check fails and identifies the affected capability without rewriting project files

#### Scenario: Complete native operations
- **WHEN** declared additions, modifications, removals and renames are fully reflected in accepted specs
- **THEN** the check passes, preserving authored format and unrelated requirements

#### Scenario: Partially delivered added requirement
- **WHEN** an accepted ADDED requirement lacks a declared scenario or contains a changed scenario body
- **THEN** sync fails with the requirement and missing or changed scenario names, without changing project files

#### Scenario: Conflicting accepted content
- **WHEN** the ADDED block differs only in prose or accepted scenarios include additional behavior
- **THEN** sync still fails and identifies the conflicting content for reconciliation

### Requirement: Archive requires synchronized declared specifications
AimSpec archive SHALL refuse to move an active change when its declared native operations remain unapplied or cannot be verified. Skipping merge or validation SHALL not waive this check.

#### Scenario: Agent merge failed before writing
- **WHEN** the caller archives with skip-specs after an unsuccessful merge
- **THEN** AimSpec returns failure with the active change and accepted specs intact

#### Scenario: Native automatic merge
- **WHEN** normal archive successfully applies the native delta
- **THEN** AimSpec verifies the result before moving the completed change

#### Scenario: No spec changes
- **WHEN** a valid documentation-only change declares no spec operations
- **THEN** synchronization adds no extra document or merge requirement

### Requirement: Supported workflow integrations use guarded archive
Generated AimSpec single and bulk archive instructions SHALL route final moves through the guarded AimSpec CLI and stop on failed dependent operations.

#### Scenario: Agent-managed merge
- **WHEN** an agent completes an intelligent sync using an installed AimSpec integration
- **THEN** final archive uses the guarded command rather than an unverified filesystem move

#### Scenario: Bulk rules are fetched before writes
- **WHEN** a confirmed bulk archive includes concrete spec deltas
- **THEN** both generated skills and commands fetch each required specs-rule snapshot once before any main-spec write or change move
- **AND** failed or invalid snapshot responses stop the whole batch before writes

### Requirement: Selected roots and native compatibility remain intact
Synchronization checks SHALL respect the selected project/store, nested capability paths and native cross-platform path containment. The upstream executable SHALL retain its existing behavior.

#### Scenario: Explicit store and Windows paths
- **WHEN** a caller selects a store on a supported operating system, including Windows
- **THEN** only that store's declared native inputs and targets are checked using platform-aware paths

#### Scenario: Upstream archive
- **WHEN** the upstream executable runs outside AimSpec mode
- **THEN** AimSpec's new guard does not change its archive behavior

### Requirement: Renames preserve behavior
AimSpec SHALL verify that surviving renamed requirements retain their original body and scenarios unless the delta explicitly modifies the destination.

#### Scenario: Corrupted manual rename
- **WHEN** a renamed requirement has lost a scenario or changed behavior without a matching modification
- **THEN** sync and archive fail and the change stays active

#### Scenario: Native automatic rename
- **WHEN** a rename runs on the original accepted specification
- **THEN** archive verifies the renamed body against the pre-merge version
