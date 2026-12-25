## Implementation
- [x] Align strict and standard single/bulk archive guidance and explain review identity.
- [x] Enrich partial ADDED synchronization diagnostics using native parsing.
- [x] Clarify source and tagged release versions in README.
- [x] Execute regression, build/type/lint/package and compatibility checks.
- [x] Complete fresh CPO/CTO retests; resolve material findings.
- [x] Prepare strictly validated native deltas and verify closure readiness.

## Executed verification
- Full compatibility invocation on candidate 1: 5,426 passed and 19 optional skips; no failures.
- Fresh CPO review caught loss of the bulk pre-write specs-rule snapshot instructions. Narrowed the adapter replacement to preserve them and added coverage for both bulk skill and command generation.
- Final candidate 2: build, TypeScript, lint, 539-file package audit and 53 affected regressions passed. Unchanged full-suite results were reused; no claim of a second full invocation.
- Fresh CPO retest passed the final candidate's generated strict/standard guidance and actual invalid-to-complete archive paths.
- Fresh CTO retest: 17/17 checks, including 41 commands with 21 expected successes and 20 expected rejections; no remaining material findings.
- Final local unreleased tarball SHA256: 0a41249d396df83c541d3ae4f15c4fd0f2404e158e19c193746cb09cd4f0acd8.
- The first new regression run failed one overly exact assertion, corrected before the passing runs; raw failure evidence remains outside source Git. Reviewer harness errors were also preserved and corrected.
- Native upstream templates and spec parsing/application remain unchanged. No tag, release or npm publication is part of this change.

Native accepted specs are merged and checked by the guarded archive command at closure. Private test projects, raw reports and logs remain in the dated operational run outside the source/package boundary.
