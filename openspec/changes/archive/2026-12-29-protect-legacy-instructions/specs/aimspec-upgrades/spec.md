## ADDED Requirements

### Requirement: Legacy instruction ownership
AimSpec SHALL protect customized project instructions during native setup and updates.

#### Scenario: Customized legacy block
- **WHEN** an instruction file contains an edited legacy marker block
- **THEN** initialization, preview and forced update identify the conflict without deleting or rewriting the file
