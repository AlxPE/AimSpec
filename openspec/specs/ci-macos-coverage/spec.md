# ci-macos-coverage Specification

## Purpose

Maintain required macOS coverage when a hosted runner pool has insufficient capacity.

## Requirements

### Requirement: Hosted macOS coverage
CI SHALL require the full macOS test suite for a code pull request.

#### Scenario: Pull request and capacity retry
- **WHEN** a pull request runs the macOS matrix
- **THEN** one hosted Mac runs the complete suite
- **AND** a capacity retry targets the alternate pool
- **AND** the summary requires successful execution

#### Scenario: Weekly compatibility
- **WHEN** scheduled CI runs
- **THEN** the full suite runs on both Apple silicon and Intel
