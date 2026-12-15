## ADDED Requirements

### Requirement: Strict archive for new AimSpec bindings
New AimSpec bindings SHALL enable strictArchive by default. Archive in strict mode SHALL require completed tasks, a current PRD review with resolved or unnecessary clarification, successful consistency review and a recorded passing check with supporting evidence.

#### Scenario: Incomplete strict change
- **WHEN** review or verification is missing, stale or blocked, or tasks are missing or incomplete
- **THEN** archive fails before writing accepted specifications even with automatic confirmation or validation disabled

#### Scenario: Upgrade or opt-out
- **WHEN** an existing binding omits strictArchive or explicitly disables it
- **THEN** upgrade preserves that behavior while specification synchronization stays required

### Requirement: Lightweight review across stores
Users SHALL be able to select expertise for multiple stages together, verify named live project files with a separate store and identify stale review inputs without duplicating policies.

#### Scenario: Changed live project file
- **WHEN** a selected file differs from its recorded content or its selection is omitted at strict closure
- **THEN** the change stays active and the operator receives recovery guidance

#### Scenario: Small refactor
- **WHEN** a refactor leaves the product contract unchanged
- **THEN** a concise no-impact review and one passing regression observation suffice without a spec delta
