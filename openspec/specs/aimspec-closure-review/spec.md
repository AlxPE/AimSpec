# aimspec-closure-review Specification

## Purpose

Makes ordinary AimSpec closure review executed checks against native acceptance before reconciling the product PRD, while keeping detailed requirements and evidence in their existing authority.

## Requirements

### Requirement: Proportionate verification is visible in ordinary closure
The default AimSpec workflow SHALL ask the agent to review native acceptance against executed checks before PRD review recording and ordinary archive, including when the optional Verify skill is not installed.

#### Scenario: Default core completion
- **WHEN** Apply reaches completion or an agent prepares to archive in a default core project
- **THEN** the existing lifecycle action requests a short acceptance-to-check review before final PRD reconciliation
- **AND** results and material gaps remain in native tasks or existing verification evidence

#### Scenario: Small change
- **WHEN** a tiny authorized change has narrow acceptance
- **THEN** one concise verification record can satisfy the guidance without a compulsory full team or a parallel task document

### Requirement: Check scope matches delivered behavior
Closure guidance SHALL distinguish model/unit checks, rendered UI observations, browser emulation and unperformed device/release checks, and request relevant regressions for the changed behavior.

#### Scenario: Rendered copy regression
- **WHEN** a change repairs visible copy or responsive UI behavior
- **THEN** the agent considers a focused rendered/DOM regression and essential responsive observations rather than claiming UI coverage from model checks alone

#### Scenario: Missing relevant test tooling
- **WHEN** an acceptance check cannot run
- **THEN** the agent records the blocker or coverage gap honestly and does not present an unexecuted check as passing

### Requirement: Evidence remains reproducible and historical
Closure guidance SHALL request declared test tooling, durable versioned installation references and unique per-change/run evidence paths while retaining existing document authority.

#### Scenario: Repeated verification
- **WHEN** verification runs again
- **THEN** new screenshots/results use a fresh run location and prior evidence stays intact

### Requirement: Low-level enforcement boundaries remain explicit
AimSpec SHALL distinguish instructed agent closure from raw archive behavior and review content identity from semantic or test approval.

#### Scenario: Raw archive bypass
- **WHEN** a caller deliberately invokes the low-level archive command without completing the project review workflow
- **THEN** the unchanged upstream command may archive valid native artifacts
- **AND** documentation and negative-control tests do not label that success as PRD or application-test approval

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

### Requirement: Lightweight review across stores
Users SHALL be able to select expertise for multiple stages together, verify named live project files with a separate store and identify stale review inputs without duplicating policies.

#### Scenario: Changed live project file
- **WHEN** a selected file differs from its recorded content or its selection is omitted at strict closure
- **THEN** the change stays active and the operator receives recovery guidance

#### Scenario: Small refactor
- **WHEN** a refactor leaves the product contract unchanged
- **THEN** a concise no-impact review and one passing regression observation suffice without a spec delta
