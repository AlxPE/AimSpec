## Why
An independent release review found that unattended native initialization or forced update can strip customized text inside legacy marker blocks.

## What Changes
Require recognized released content before allowing legacy cleanup. Reject ambiguous ownership before any writes.

## Capabilities
- Modified: aimspec-upgrades

## Impact
AimSpec project init, update and preview. The native cleanup implementation stays intact.
