# Maintainer workspace consolidation

Maintained source is isolated in framework/ and operational support in support/. Workspace rules, the layout guide and support governance now have one versioned editable copy under .workspace/. Runtime package contents remain controlled by the existing package allowlist.

## Delivered code and documentation

The source increment scopes maintainer outputs, improves test failure diagnostics, makes local npm/Git fixtures tolerate checkout paths containing spaces, and lets affected archive fixtures settle their initial synced-filesystem metadata before mutation tests begin. Runtime archive and shell-safety guards are unchanged. The fixture helper does not retry a failed CLI operation.

## Executed verification and limits

- Build, TypeScript, lint, package allowlist/privacy audit (539 files) and CLI identity passed.
- Focused AimSpec run: 92 passed.
- Last full compatibility invocation: 5,420 passed, 1 intermittent archive-input-state failure, 19 optional skips. That failed raw invocation is retained locally.
- Final scoped recheck of the three affected fixture files: 43 passed, 0 failed. Combining those executed outcomes with unchanged-runtime full-run observations gives 5,421 passed and 19 skips. This is reconciled coverage, not a new clean full invocation.
- Current GitHub pull-request checks supply separate CI evidence. Report their observed state at the merge handoff.

## Preserved and excluded local records

The move hash-checked 73,647 original regular files before intentional changes/cleanup. Six compact historical evidence/source archives and eight unique package artifacts were verified; visible original summaries were kept unchanged. Reconstructible dependency/cache/checkout bulk was removed. Supporting storage was reduced from approximately 1.2 GiB of raw audits to approximately 176 MiB including retained archives and records.

Raw machine-specific manifests, private logs, binary evidence and recovery bundles are retained on Drive outside this Git root and are intentionally not published here. A recovery/preservation commit is not an AimSpec feature merge or release. Do not infer unrelated project status from this record.
