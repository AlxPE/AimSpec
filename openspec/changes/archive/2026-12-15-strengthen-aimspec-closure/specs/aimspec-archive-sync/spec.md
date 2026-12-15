## ADDED Requirements

### Requirement: Renames preserve behavior
AimSpec SHALL verify that surviving renamed requirements retain their original body and scenarios unless the delta explicitly modifies the destination.

#### Scenario: Corrupted manual rename
- **WHEN** a renamed requirement has lost a scenario or changed behavior without a matching modification
- **THEN** sync and archive fail and the change stays active

#### Scenario: Native automatic rename
- **WHEN** a rename runs on the original accepted specification
- **THEN** archive verifies the renamed body against the pre-merge version
