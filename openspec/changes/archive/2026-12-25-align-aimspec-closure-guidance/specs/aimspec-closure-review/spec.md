## MODIFIED Requirements

### Requirement: Strict archive for new AimSpec bindings
New AimSpec bindings SHALL enable strictArchive by default. Archive in strict mode SHALL require completed tasks, a current PRD review with resolved or unnecessary clarification, successful consistency review and a recorded passing check with supporting evidence.

#### Scenario: Incomplete strict change
- **WHEN** review or verification is missing, stale or blocked, or tasks are missing or incomplete
- **THEN** archive fails before writing accepted specifications even with automatic confirmation or validation disabled

#### Scenario: Upgrade or opt-out
- **WHEN** an existing binding omits strictArchive or explicitly disables it
- **THEN** upgrade preserves that behavior while specification synchronization stays required

#### Scenario: Strict generated archive guidance
- **WHEN** a user follows a generated single or bulk archive skill or command in strict mode with zero or incomplete tracked tasks
- **THEN** the guidance keeps that change active, excludes it from archive choices and offers no task-confirmation override

#### Scenario: Standard generated archive guidance
- **WHEN** strictArchive is false or absent
- **THEN** generated guidance preserves standard task-warning confirmation while retaining mandatory synchronization

#### Scenario: Review record is not archive readiness
- **WHEN** review identity is recorded while tasks remain incomplete
- **THEN** guidance explains that recording does not authorize strict archive and requires checklist completion and reassessment
