# AimSpec

AimSpec extends OpenSpec with PRD reconciliation and configurable specialist support.

An independent MIT-licensed fork of [OpenSpec](https://github.com/Fission-AI/OpenSpec), based on v2.4.1 by FISSION AI INC and the OpenSpec contributors. Initial preview release: **0.1.0**.

## Why AimSpec

A completed change should leave the product brief current. The agent should also use expertise suited to the task. AimSpec adds these steps to OpenSpec’s existing workflow:

- **Reconcile the PRD:** update affected product-level requirements or record a specific no-impact result. Keep detailed behavior in OpenSpec.
- **Review consistency and ask questions:** check the brief against the completed change. Ask the owner when affected requirements are ambiguous and wait before finalizing them or closing the change.
- **Choose relevant specialists:** use configurable product, engineering and review perspectives, with optional bindings to vetted local skills. Select roles by stage, topic and risk.

## Install

Requires **Node.js 22.20.0 or later**. Install the preview package from GitHub Releases:

```sh
npm install --global https://github.com/AlxPE/AimSpec/releases/download/aimspec-v0.1.0/alxpe-aimspec-0.1.0.tgz
```

Then initialize a project. This example uses Codex:

```sh
cd your-project
aimspec init --tools codex --scope project
aimspec configure --prd docs/PRD.md
```

The PRD path must point to an existing document. If you have a brief instead, ask your agent to draft a PRD for review first. Select another supported coding assistant with `--tools`.

## Work as usual

Use the familiar OpenSpec skills: explore, propose, apply, review and archive. Skill names remain `openspec-*`; for example, ask Codex to use `$openspec-propose`. Generated terminal instructions use `aimspec`.

Inspect specialist selection or capture/check a review for an active change:

```sh
aimspec specialists --stage apply --risk medium --json
aimspec review record your-change
aimspec review check your-change
```

The agent authors the review assessment before recording it. The checker verifies its structure and whether the reviewed inputs changed; it does not write PRD prose.

## Configure each project

| File | Purpose |
|---|---|
| `openspec/aimspec.json` | PRD paths, enabled specialist roles, local skill bindings and review policy |
| `openspec/config.yaml` | OpenSpec context and lifecycle connections |
| `openspec/extensions/aimspec/` | Installed reconciliation policy and specialist role guidance |

Product documents stay in their own project. Configure custom roles or bind the built-in perspectives to skills your team has reviewed. Higher-risk work requires independent review under the configured policy.

These are instructions for your coding agent. AimSpec does not launch specialist agents or download skills automatically. A passing freshness check does not establish that a semantic review happened or that application tests passed.

See [the configuration guide](docs/aimspec.md) for overrides, review records and update behavior.

## Upstream and license

OpenSpec provides the underlying workflow, CLI and tool integrations. AimSpec’s additions are documented in [UPSTREAM.md](UPSTREAM.md). The upstream MIT copyright and permission notice are preserved in [LICENSE](LICENSE).

AimSpec is independently maintained and is not an official OpenSpec release.
