# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Skills

Agent skills for this repository are maintained in `.agents/skills/`. Each skill is a directory containing a `SKILL.md` file. When asked to perform a task that matches a skill name, read the corresponding `SKILL.md` and follow its instructions.

Available skills:

- `.agents/skills/create-compliant-pr/` — Create a PR that passes all busola CI checks
- `.agents/skills/cve-check/` — Assess a single CVE against busola's code — identifies the affected Dockerfile and recommends risk-accept or fix
- `.agents/skills/validate-extension/` — Validate a custom-resource extension against the extensibility rules in `docs/contributor/extensibility/` and emit a structured findings report with fixes (read-only)
- `.agents/skills/accessibility-audit/` — Run the existing @continuum accessibility harness against a Busola view and emit a severity-ranked report with concrete fixes (reuses `tests/integration/tests/accessibility`; read-only toward source)
- `.agents/skills/review-pr/` — Review a pull request's changes against a GitHub issue's requirements and acceptance criteria
- `.agents/skills/pr-description/` — Generate a PR description from the project template
- `.agents/skills/ui-text/` — Audit and fix user-visible text in `public/i18n/en.yaml` against Kyma content guidelines (`/ui-text` for full-file cleanup, `/ui-text review` for PR review)
- `.agents/skills/review-code/` — Review current branch changes against a GitHub issue's requirements and acceptance criteria
- `.agents/skills/check-unused-translations/` — Find translation keys in public/i18n/en.yaml that are not used in src/
- `.agents/skills/analyze-pr-tests` — Analyze Cypress integration test failures on a given PR
- `.agents/skills/bump-dependency/` — Safely bump a single npm dependency: fetch changelog, check for breaking changes, scan codebase, optionally apply fixes, run lint/typecheck
- `.agents/skills/watch-and-rerun-ci-pr/` — Watch a PR's CI checks and rerun flaky failures until the PR is green
- `.agents/skills/watch-and-rerun-ci-release/` — Watch a release workflow run's CI and rerun only the failed (flaky) jobs until the release run is green
- `.agents/skills/watch-and-rerun-ci-mq/` — Watch a PR's merge queue CI and re-add to the queue on flaky failures until the PR is merged

> **Note:** To expose these as native Claude Code slash commands (e.g. `/create-compliant-pr`), place a markdown file per skill in `.claude/commands/` (e.g. `.claude/commands/create-compliant-pr.md`).
