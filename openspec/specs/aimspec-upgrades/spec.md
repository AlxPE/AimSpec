# aimspec-upgrades Specification

## Purpose

Preserve project ownership and verifiable closure while upgrading from supported AimSpec releases.

## Requirements

### Requirement: Safe project upgrades
AimSpec SHALL preserve project inputs and reject ambiguous ownership before updating integrations.

#### Scenario: Preview and retry
- **WHEN** a supported project previews and applies an upgrade on macOS, Linux or Windows
- **THEN** the preview reports planned changes without writing
- **AND** repeating the update preserves bindings, custom files, changes, archives and evidence

#### Scenario: Conflicting or incomplete installation
- **WHEN** managed content is customized or a required binding is invalid
- **THEN** the upgrade stops with recovery guidance before replacing that content

### Requirement: Release verification
Maintainers SHALL require compatibility and privacy checks against the actual distribution.

#### Scenario: Failed gate
- **WHEN** a historical upgrade, integrity or privacy check fails
- **THEN** publication remains blocked

### Requirement: Recorded review blockers
AimSpec SHALL respect explicit review blockers in every archive mode.

#### Scenario: Standard archive
- **WHEN** a standard project has a blocked assessment
- **THEN** archive refuses the change while a missing optional assessment remains allowed

### Requirement: Legacy instruction ownership
AimSpec SHALL protect customized project instructions during native setup and updates.

#### Scenario: Customized legacy block
- **WHEN** an instruction file contains an edited legacy marker block
- **THEN** initialization, preview and forced update identify the conflict without deleting or rewriting the file

### Requirement: Installed executable guidance
Generated AimSpec guidance SHALL direct users to the installed executable.

#### Scenario: Update and help
- **WHEN** an adopting project installs or upgrades its workflow
- **THEN** help references and update instructions use aimspec and retain native skill names
