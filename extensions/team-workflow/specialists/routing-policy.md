# Specialist routing

Select expertise for the current work and risk. `aimspec specialists --stage <stage> --risk <risk> --topic <topic>` reads the selected project's `openspec/aimspec.json` and reports relevant built-in role contracts and configured local skills.

- Product: user problem, scope, functional acceptance, platform distinctions and PRD consistency.
- Engineering: technical approach, compatibility, implementation and failure modes.
- Review: acceptance-to-check coverage, negative cases, regression risk and evidence.

The built-in contracts are lightweight perspectives, not claims of deep domain expertise. A project may bind vetted repository-relative `SKILL.md` files, customize stage/topic triggers, add roles, disable roles or disable routing. A missing configured path or required unbound role produces a clear setup error; do not install external skills automatically or pretend they were read. Review a new external skill's instructions, dependencies, provenance/license and side effects before first use.

Use one coordinating agent with relevant perspectives by default. Select additional technical roles only where the work warrants them. High-risk work selects a review perspective and reports that independent review is required before closure; use a separate reviewer only when the user or adopted project policy authorizes delegation. A role selection report does not launch agents, establish independence or prove a review happened. Record actual reviewers, inputs, checks and gaps in the change's existing evidence.

Examples of high-risk boundaries include authorization, personal data, destructive migrations, account isolation, offline durability and shared contracts. State the risk assessment; do not lower it merely to skip review. Ask about unresolved product intent and wait before finalizing affected decisions. Keep standard OpenSpec artifacts as the work authority.
