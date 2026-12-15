## Implementation
- [x] 1.1 Verify surviving rename bodies and scenarios on both archive paths.
- [x] 1.2 Assign a unique candidate version and guard release reuse.
- [x] 1.3 Batch specialist queries and avoid redundant calls.
- [x] 1.4 Check explicitly supplied live files across stores.
- [x] 1.5 Deduplicate policy entries.
- [x] 1.6 Identify missing and stale inputs with recovery instructions.
- [x] 1.7 Enforce strict closure by default on new bindings and preserve upgrade settings.
- [x] 1.8 Keep internal changes concise using native skip_specs.

## Verification
- [x] 2.1 Run the build, type checks, lint, regression suite, package audit and native validation.
- [x] 2.2 Exercise the packed CLI across three project workflows, preserve settings and check failure recovery.
- [x] 2.3 Include Windows CI coverage for path handling.

## Executed checks

- 1.1, 1.4, 1.7: Real CLI tests blocked manual rename corruption in normal and skip modes, changed or omitted external inputs, open or absent tasks, missing and stale reviews. Corrected inputs passed. The 0.1.2 upgrade preserved the binding and PRD byte for byte.
- 1.2, 1.5, 1.6: The candidate reports 0.2.0. Version guard accepted the new version and rejected a mismatched release tag. Policy entries were unique. The live-file recovery hint was exercised with the selected store.
- 1.3, 1.8: One batch matched eight role queries (4,214 vs 10,516 JSON bytes). A no-delta refactor kept the PRD and spec unchanged and repeated 22 passing process checks.
- 2.1: Build, TypeScript, ESLint, package audit (539 files) and the full suite passed locally (5,405 passed, 19 skipped). Standard validation passed. Strict validation of the change passed. Seven untouched upstream specifications retain long-text warnings in strict mode.
- 2.2: Three isolated projects completed nine strict cycles. Browser checks used Chrome at 320 and 1280 pixels, CLI checks exercised subprocesses, and HTTP checks used loopback and a separate planning store. All nine reviews and specification snapshots replayed against the final packed CLI after store hint corrections.
- 2.3: Windows CI job added. Local verification ran on macOS. Windows execution and publishing remain outside this run.
