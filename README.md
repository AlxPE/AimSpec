# AimSpec

AimSpec extends OpenSpec with PRD reconciliation and configurable specialist support.

An independent MIT-licensed fork of [OpenSpec](https://github.com/Fission-AI/OpenSpec), based on v2.4.1 by FISSION AI INC and the OpenSpec contributors. Source preview **0.2.1 (unreleased)**. The tagged release installation example below uses **0.2.0**; it does not install this unreleased source build.

## Why AimSpec

A completed change should leave the product brief current. AimSpec adds three steps to OpenSpec's workflow:

- **Reconcile the PRD:** update affected product-level requirements or record a specific no-impact result. Keep detailed behavior in OpenSpec.
- **Review consistency and ask questions:** check the brief against the completed change. Ask the owner when affected requirements are ambiguous and wait before finalizing them or closing the change.
- **Choose relevant specialists:** select configurable product, engineering and review perspectives by stage, topic and risk, with optional vetted local skill bindings.

## Work as usual: in your coding assistant

Use AimSpec through chat. Your agent follows the workflow skills and runs the CLI underneath; you do not need to type terminal commands for everyday work.

For first-time setup, ask your agent:

> Set up AimSpec in this repository for Codex using this README. Preserve existing project settings and bind our existing PRD. Ask if the PRD or its authority is unclear.

Your agent can handle setup using the installation instructions below. If there is only a brief, agree a draft PRD with the agent before binding it. AimSpec creates no product requirements automatically.

After setup, ask naturally: “Use OpenSpec to explore this feature,” or invoke a skill explicitly in Codex with `$openspec-explore`. Skill names remain `openspec-*`; generated terminal commands use `aimspec`. Other supported coding assistants may expose different invocation syntax.

### Example: add saved searches

| Step | Ask the agent | Documents affected |
| --- | --- | --- |
| 1. Explore | “Explore saved searches using OpenSpec.” | Reads the PRD, specs and code; no required change artifacts yet. |
| 2. Propose | “Propose `add-saved-searches`.” | Creates `openspec/changes/add-saved-searches/` with `proposal.md`, delta `specs/`, `design.md` and `tasks.md` under the standard schema. Review the proposal before implementation. |
| 3. Apply and verify | “Apply the change and test its acceptance scenarios.” | Updates application code/tests and task progress. Relevant specialist guidance is selected. |
| 4. Reconcile and review | “Reconcile the PRD and check consistency.” | Updates the configured PRD at product level, or records specific no-impact in `prd-review.json`. Asks about affected ambiguity and captures/checks review evidence. |
| 5. Sync and archive | “Sync the specs, then archive the completed change.” | Merges deltas into `openspec/specs/<capability>/spec.md`; the guarded CLI verifies delivery before moving the change into `openspec/changes/archive/`. |

You can revisit earlier artifacts as you learn. Keep detailed scenarios/design in OpenSpec and the readable product summary in the PRD.

### All chat workflow commands

In Codex, prefix a skill name with `$`. **Core** skills are installed by default. Extra skills require a custom profile; ask your agent to enable them. The router is installed alongside the selected workflows.

| Skill | Purpose | Availability |
| --- | --- | --- |
| `openspec` | Route a natural-language request to the right workflow. | Router |
| `openspec-explore` | Investigate intent, code and options. | Core |
| `openspec-propose` | Draft a change and its planning artifacts. | Core |
| `openspec-apply-change` | Implement tasks and track progress. | Core |
| `openspec-update-change` | Revise an existing change as scope evolves. | Core |
| `openspec-sync-specs` | Merge change deltas into the main specs. | Core |
| `openspec-archive-change` | Review completion and archive one change. | Core |
| `openspec-new-change` | Start a change for step-by-step planning. | Extra |
| `openspec-continue-change` | Create the next ready planning artifact. | Extra |
| `openspec-ff-change` | Create planning artifacts in one pass. | Extra |
| `openspec-verify-change` | Compare implementation with change artifacts. | Extra |
| `openspec-bulk-archive-change` | Review and archive several changes. | Extra |
| `openspec-onboard` | Walk through a complete example cycle. | Extra |

## Manual CLI installation

Use this if you prefer terminal setup, or let your agent run it. Requires **Node.js 22.20.0+**. This example installs the tagged **0.2.0** package. To test the current **0.2.1** source, build and pack this checkout using the maintainer instructions; no 0.2.1 release is implied.

```sh
npm install --global https://github.com/AlxPE/AimSpec/releases/download/aimspec-v0.2.0/alxpe-aimspec-0.2.0.tgz
cd your-project
aimspec init --tools codex --scope project
aimspec configure --prd docs/PRD.md
```

The PRD path must point to an existing project document. Select another supported assistant with `--tools`.

### CLI command reference

These are command families; use `aimspec <command> --help` for flags and subcommands. The chat workflows above orchestrate them for you.

| Command after `aimspec` | Purpose |
| --- | --- |
| `init` / `update` | Initialize integrations / refresh installed instructions and policies. |
| `setup` / `configure --prd <paths>` | Install policies in an existing root/store / bind existing PRDs. |
| `specialists` | Select configured perspectives by stage, topic and risk. |
| `review record <change>` / `review check <change>` | Capture / check PRD review content identity. |
| `sync check <change>` | Read-only check that declared native deltas reached accepted specs. |
| `new` / `change` / `spec` | Create items / manage changes / inspect specifications. |
| `list` / `show` / `view` | List items / show one / open the terminal dashboard. |
| `status` / `instructions` | Inspect artifact readiness / get artifact and lifecycle instructions. |
| `validate` / `archive` | Validate artifacts / archive a completed change and update main specs. |
| `config` / `preset` | Configure global workflow settings / link project presets. |
| `schema` / `schemas` / `templates` | Manage schemas / list schemas / locate artifact templates. |
| `lifecycle` | Inspect configured lifecycle actions and hooks. |
| `store` / `context` / `doctor` / `workset` | Manage planning roots / inspect context and health / compose local working views. |
| `version` / `help` | Show AimSpec/base versions / command help. |
| `install` / `feedback` / `completion` | Preview limitations: self-upgrade, upstream issue submission and completion generation are disabled; see the configuration guide. |

## Configure each project

| File | Purpose |
| --- | --- |
| `openspec/aimspec.json` | PRD paths, enabled specialist roles, local skill bindings and review policy. |
| `openspec/config.yaml` (or existing `.yml`) | OpenSpec context and lifecycle connections. |
| `openspec/extensions/aimspec/` | Installed reconciliation policy, specialist role guidance and checker. |
| `openspec/changes/<change>/prd-review.json` | Agent-authored PRD assessment and captured content identity. |

Product documents stay in their own project. Configure custom roles or bind perspectives to skills your team has reviewed. Instructions-only roles may omit `skill`. Review records track all enabled bound skill files; changes invalidate the record, and missing enabled files stop the check. Higher-risk work requires independent review under the configured policy.

Ordinary completion includes a brief acceptance-to-executed-check review in existing tasks/evidence, even without the optional Verify skill. Use relevant rendered regressions, declared test tooling and fresh per-run evidence paths. The agent authors the review before recording it. AimSpec does not launch specialist agents or download skills automatically. Its checker detects missing, blocked or stale review evidence; a passing check does not certify semantic review or application testing. AimSpec archive now verifies declared spec synchronization before moving a change, including with `--skip-specs` or `--no-validate`. Generated archive workflows use that command. New AimSpec projects default to `"strictArchive": true` in `openspec/aimspec.json`. This requires a completed checklist, current PRD review, clear decisions and recorded passing verification. Existing bindings keep their settings. Set `false` for standard mode. Manual filesystem moves and the upstream executable are outside this guard.

See [the configuration guide](docs/aimspec.md) for overrides, review records, separate stores and update conflicts.

## Upstream, maintenance and license

OpenSpec provides the underlying workflow, CLI and integrations. AimSpec is independently maintained and is not an official OpenSpec release. The upstream MIT notice is preserved in [LICENSE](LICENSE); see [NOTICE](NOTICE) and [UPSTREAM.md](UPSTREAM.md).

A fork is a packaging choice, not a license requirement. AimSpec pins its base; there is no automatic or required upstream merge schedule. Review useful fixes and security updates, adopt selected releases deliberately and run compatibility checks. Project policies can also be distributed as an extension without forking the core; that would be a different distribution from this preview.

The repository's `AGENTS.md` guides framework maintenance and `CHANGELOG.md` records releases. Neither ships in the installable package or gets copied into adopting projects. Run `pnpm audit:package` after building to check the release allowlist and privacy/credential patterns.
