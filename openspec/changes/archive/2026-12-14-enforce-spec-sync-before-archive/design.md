# Context

The native archive engine already parses and reapplies ordinary native operations idempotently. Reuse that implementation as the read-only comparison oracle; do not create another Markdown parser or requirements schema. Rename chains/cycles and rename-then-removal are not always replayable against their final state, so project their declared terminal names using the native parser, validate the native delta first, compare changed content, and reject invalid self-renames explicitly. The source uses native spec-driven authoring.

# Decisions

1. Keep new logic under src/aimspec. Reuse native selected-root, spec discovery/path containment, retirement metadata and application semantics. A read-only check reports pending or invalid operations without changing accepted specs, PRDs or archive files.
2. Guard every final forward archive move in AimSpec mode. Skip-specs means do not merge; it does not waive synchronization. Normal archive may merge then pass. No-validate/yes never disable this check. Upstream executable mode is unchanged.
3. Replace known bare-move examples in generated AimSpec single/bulk archive integrations with the guarded CLI, preserving selected-store flags. Explain that manual filesystem operations cannot be prohibited.
4. Preserve document authority and workflow economy: one PRD, native deltas/tasks, no new record schema or universal testing gate. Use explicit current store paths; Node path helpers and native containment cover Windows/nested capabilities.
5. Keep dependent writes/assertions fail-fast and inspect bounded actual results. Test malformed/partial/stale operations and preservation, then verify the actual packed candidate with fresh agent contexts.

# Validation

Targeted native-operation tests plus executable integration negatives and positive auto/manual sync; root/store confinement; upstream compatibility; build/typecheck/lint/full suite/package audit. Reproduce the previously missed-sync state in a copy and verify blocked archive then repair/success. Fresh end-to-end project cycles use the updated artifact, no inherited creator history. Node/OS coverage limits remain explicit; Windows CI is required for cross-platform path changes when available.
