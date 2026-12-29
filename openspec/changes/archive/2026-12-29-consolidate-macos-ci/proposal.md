## Why
Two independent macOS allocations repeatedly prevented the full suite from running even when one machine was available.

## What Changes
Run the full suite on one Mac per PR. Keep alternate-pool retries and add weekly Intel coverage.

## Capabilities
- Modified: ci-macos-coverage

## Impact
CI allocation and verification only.
