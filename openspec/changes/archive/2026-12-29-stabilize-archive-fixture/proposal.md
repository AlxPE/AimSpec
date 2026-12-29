## Why
The CLI archive regression intermittently rejected the billing fixture because spec fingerprints changed before applying the delta.

## What Changes
Wait for stable fixture inputs and surface CLI diagnostics. The cli-archive contract remains intact.

## Capabilities
- No behavior changes.

## Impact
Archive end-to-end tests only.
