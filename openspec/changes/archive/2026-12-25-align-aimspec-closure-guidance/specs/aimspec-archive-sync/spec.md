## MODIFIED Requirements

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

### Requirement: Supported workflow integrations use guarded archive
Generated AimSpec single and bulk archive instructions SHALL route final moves through the guarded AimSpec CLI and stop on failed dependent operations.

#### Scenario: Agent-managed merge
- **WHEN** an agent completes an intelligent sync using an installed AimSpec integration
- **THEN** final archive uses the guarded command rather than an unverified filesystem move

#### Scenario: Bulk rules are fetched before writes
- **WHEN** a confirmed bulk archive includes concrete spec deltas
- **THEN** both generated skills and commands fetch each required specs-rule snapshot once before any main-spec write or change move
- **AND** failed or invalid snapshot responses stop the whole batch before writes
