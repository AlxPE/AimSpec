# ci-macos-coverage Specification

## Purpose

Maintain required macOS coverage when a hosted runner pool has insufficient capacity.

## Requirements

### Requirement: Hosted macOS coverage
CI SHALL run both required macOS shards and preserve their checks across capacity retries.

#### Scenario: Pull request and capacity retry
- **WHEN** a pull request runs the macOS matrix
- **THEN** both shards run across the standard and Intel pools
- **AND** a capacity retry targets the alternate pool for the affected shard
- **AND** the summary requires both shards to pass
