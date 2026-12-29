## Why
Hosted Intel capacity prevented a required macOS shard from starting through four attempts. The other shard passed. The configuration currently routes both to one pool.

## What Changes
Use both hosted macOS pools on pull requests and alternate pools on retries. Keep every test, summary check and release gate.

## Capabilities
- New: ci-macos-coverage

## Impact
CI routing only. No new infrastructure.
