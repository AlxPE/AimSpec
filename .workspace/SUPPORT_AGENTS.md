# AimSpec support work

This directory holds operational support for the canonical ../framework repository. Follow ../AGENTS.md and keep all new folders under this AimSpec root.

Historical audits are evidence, not active production source. Preserve relevant reports, versions/hashes, patches, important synthetic project source and failures. Run every operational experiment, audit and test in tests/YYYY-MM-DD-test-name/, using a descriptive test name and the run date. Keep that run’s fixtures, candidates, logs, reports and artifacts together; use its tmp/ and cache/ children for temporary/tool state. Do not create shared undated test or scratch folders. After verification remove reconstructible dependencies, installed framework copies, caches and disposable fixture bulk. Preserve unique dirty Git work in a labeled commit/bundle before removing a checkout, and report integration/release status separately. Do not edit old receipts/logs to make a moved or failing run appear current.

These support instructions are versioned in ../framework/.workspace/SUPPORT_AGENTS.md and exposed here through an internal symlink. Private/raw evidence and binary archives are deliberately kept on Drive outside the production source repository. Report their exclusion at handoff; do not imply that a source push uploaded them.
