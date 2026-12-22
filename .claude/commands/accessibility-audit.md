---
description: Run Busola's existing @continuum accessibility harness against a view and emit a severity-ranked report with concrete fixes
argument-hint: '<view name | navigation path | list of views>'
allowed-tools: Read, Grep, Glob, Bash, Write
---

Read `.agents/skills/accessibility-audit/SKILL.md` and follow it. Parse `$ARGUMENTS` for the view(s) to audit (a view name, a navigation path like `Workloads > Cron Jobs`, or a list). If no target is given, ask the user which view(s) to audit — do not guess.

The audit needs a live environment (a running cluster + Busola on 8080/3001 + login config). If login/cluster selection fails, stop and report the precondition rather than emitting findings.

The agent reuses the existing harness (it does not re-implement checks). It is read-only toward the cluster (it audits existing resources; for namespaced views, ask for the namespace). Its only writes are a temporary `tests/accessibility/_audit.spec.js` (deleted after the run) and the timestamped report under `accessibility-audit-reports/`. A requested view with no result is reported as NOT RUN, and a failed Cypress run is never reported as PASS. Apply a source fix only if the user explicitly asks after seeing the report.

Without a cluster, you can still dry-validate the interpretation against `.agents/skills/accessibility-audit/fixtures/sample-concerns.json` (compare to `fixtures/expected-report.md`), and the degraded (catalog-unreachable) path against `fixtures/sample-concerns-degraded.json` (compare to `fixtures/expected-report-degraded.md`).

## Usage

```
/accessibility-audit Pods                      → audit a single view
/accessibility-audit Workloads > Cron Jobs     → audit a view reached by a nav path
/accessibility-audit Pods, Deployments         → audit several views in one report
/accessibility-audit                           → ask which view(s) to audit
```
