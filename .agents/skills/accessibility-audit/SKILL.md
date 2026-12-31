---
name: accessibility-audit
description: Run Busola's existing @continuum accessibility harness against a view (or set of views) and emit a severity-ranked report with concrete fixes. Accepts a view name, a navigation path, or a list of them. Reuses the existing harness — it does not re-implement accessibility checks. Its only writes are a temporary Cypress spec it deletes after the run and a timestamped Markdown report under accessibility-audit-reports/.
---

# Accessibility audit

A contributor wants to know **"is this Busola view accessible, and what do I fix?"** against
WCAG / Section 508 / SAP Fiori guidelines, before it reaches review.

This skill owns the whole loop: target a view → run the **existing** @continuum harness against
it → capture the structured concerns → interpret and rank them against the guidelines → emit one
report of issues (most-severe first) with concrete remediation.

It **reuses the existing accessibility harness** (`tests/integration/tests/accessibility/`,
the @continuum engine, `npm run test:accesibility`). It does **not** re-implement checks.

Its only writes are a **temporary** spec (`tests/accessibility/_audit.spec.js`, deleted after
the run) and a **timestamped** report under `accessibility-audit-reports/`. It does not edit
Busola source. See the Safety rule.

## Trigger

Invoked by the `/accessibility-audit` slash command (see
`.claude/commands/accessibility-audit.md`), or whenever a contributor asks to audit, scan, or
check a Busola view's accessibility.

## Tools

- `Read` / `Glob` / `Grep` — read the existing accessibility specs, the continuum command
  definitions (`tests/integration/continuum/cypress.js`), the template, and the dumped JSON.
- `Bash` — run the Cypress audit (`npx cypress run --spec tests/accessibility/_audit.spec.js --browser chrome`
  from `tests/integration`), manage the temp
  dump dir, and create the report dir.
- `Write` — write the temporary `_audit.spec.js` (then delete it) and the timestamped report.

## Inputs

Parse `$ARGUMENTS` and the conversation for the target:

- **A view name or navigation path** — e.g. `Pods`, or `Workloads > Cron Jobs`. Audit that view.
- **A list** — audit each in turn; the report covers all of them.

If no target is given, **ask the user** which view(s) to audit. **Do not guess a view.**

**Namespaced views** (Pods, Deployments, Cron Jobs, …) also need a **namespace** — take it from the
request, otherwise **ask**; do not guess one. The skill audits an **existing** namespace as-is (see
"Cluster state: read-only" below); it never creates one.

## Preconditions — check before running

The accessibility specs drive a real browser, so they need:

1. A **running cluster** and a **running Busola** (frontend on 8080, backend on 3001 — `npm start`).
2. For a namespaced view, the **namespace already exists** on the cluster. If
   `cy.goToNamespaceDetails('<ns>')` cannot find it, that is a precondition failure — stop and
   report it; do not create it.
3. `tests/integration` dependencies are installed (`cd tests/integration && npm ci`). This pulls
   `@continuum/continuum-javascript-professional` from the vendored, **licensed** tarball in
   `tests/integration/lib/` — if the tarball is missing or the install fails, stop; the harness
   cannot run.
4. `tests/integration/fixtures/kubeconfig.yaml` exists. It is git-ignored (never committed), is
   what `cy.loginAndSelectCluster` actually reads, and must be supplied by the contributor. If it is
   missing, stop and say so. (OIDC kubeconfigs additionally need the credentials the other
   integration tests use, passed as Cypress env variables.)
5. Google **Chrome** is installed (the run uses `--browser chrome`).

If login or cluster selection **fails**, the environment is not available: **stop and report the
precondition**. Do **not** emit a report with invented findings — a missing environment is a
precondition failure, never a PASS.

## Rule sources

The checks themselves are owned by @continuum (configured in
`tests/integration/continuum/continuum.conf.js` against WCAG 2.0/2.1 A/AA/AAA, Section 508, and
SAP Standards). This skill **interprets** what continuum returns; it does not define new rules.
The standards a concern violates come from the concern's own `_bestPracticeStandards` and
`_bestPracticeDetailsUrl`. `_bestPracticeStandards` entries are only `{ id, name }` (e.g.
`{ id: 1387, name: "WCAG 2.1 Level A" }`) — there is **no** success-criterion number, level, or
description field, so never cite criterion numbers such as "4.1.2" or "1.4.3" in a report.

## Workflow

### 1. Resolve the target

First run the stale-spec guard from step 2 (before writing anything). Then always run through a **single generated throwaway spec** `tests/accessibility/_audit.spec.js` —
this is the only place `dumpAccessibilityConcerns` is called, and it keeps every write inside the
temp file the skill deletes (the committed `test-acc-*.spec.js` specs are **never** edited). Copy
`.agents/skills/accessibility-audit/templates/audit-view.spec.template.js` and fill, **one
`it` block per requested view**, so a list of views produces one spec that dumps each in turn
(the dump command accumulates all views into one `concerns.json`). For each view fill:

- `{{VIEW_LABEL_JSON}}` — the view's human-readable label as a JSON string literal: the output of
  `JSON.stringify(label)`, quotes included, e.g. `"User's roles"`. Do not wrap it in extra quotes
  and do not escape the label by hand. It is also the dump entry label.
- `{{NAVIGATION_STEPS}}` — the `cy.navigateTo(...)` / click steps that reach the view (model them
  on the existing accessibility specs and `tests/integration/support/navigate-to.js`).
- `{{VISIBLE_ASSERT}}` — an assertion the view rendered (e.g.
  `cy.contains('ui5-title', '<Title>').should('be.visible')`).

**Namespaced views:** `{{NAVIGATION_STEPS}}` must first enter the user's namespace, e.g.
`cy.goToNamespaceDetails('<ns>'); cy.navigateTo('Workloads', 'Pods');`. Do **not** call
`createNamespace`, `loadFiles`, `saveChanges`, or any other command that creates, edits, or
deletes cluster resources.

**Reusing an existing spec's steps (B fallback):** if a `tests/accessibility/test-acc-*.spec.js`
already navigates to the requested view, copy its **navigation steps only** into the generated spec rather
than inventing them (drop its namespace/resource setup and cleanup — see Cluster state below) — but still run through the generated `_audit.spec.js` (the existing specs
do not call `dumpAccessibilityConcerns`, so running them directly captures nothing).

### 2. Run the harness

From `tests/integration`, with an **exported** temp dump dir and a single `--spec`. `export` so the
env reaches the `cypress` child process. The stale-spec guard runs **before** the spec is written
(step 1), and a `trap` removes the generated spec when the command ends, even if Cypress crashes
or is interrupted. The trap deliberately does **not** remove the dump dir — step 3 still has to
read it (step 6 deletes it). Each Bash call is a fresh shell, so print the dump dir path and the
Cypress exit code and carry both forward:

```bash
cd tests/integration
SPEC=tests/accessibility/_audit.spec.js

# Guard (run BEFORE writing the generated spec in step 1): a leftover from a crashed run is a
# generated, git-ignored, skill-owned file — remove it so it is never run or mistaken for fresh.
[ -f "$SPEC" ] && { echo "removing stale $SPEC"; rm -f "$SPEC"; }

# ... step 1 writes $SPEC here ...

trap 'rm -f "$SPEC"' EXIT
export ACC_DUMP_DIR="$(mktemp -d)"
echo "ACC_DUMP_DIR=$ACC_DUMP_DIR"
npx cypress run --spec "$SPEC" --browser chrome
echo "cypress exit code: $?"
# for a local dev Busola, prefix the npx line: CYPRESS_LOCAL_DEV=true
```

Invoke `cypress run` directly (not `npm run test:accesibility`, whose script hardcodes its own
`--spec` glob) so exactly the generated spec runs. A bare `ACC_DUMP_DIR=...` on its own line is
**not** exported to the child — it must be `export`ed (or inline-prefixed on the `npx` line), or
`dumpAccessibilityConcerns` no-ops and no `concerns.json` is written.

`ACC_DUMP_DIR` activates the opt-in `dumpAccessibilityConcerns` command (added to
`continuum/cypress.js`), which writes `${ACC_DUMP_DIR}/concerns.json`. Without it the harness is
unchanged.

### 3. Read the structured concerns

Read `${ACC_DUMP_DIR}/concerns.json` — an array of `{ label, url, title, concerns }`, one entry
per audited view. Each concern carries: `_path`, `_attribute`, `_bestPracticeId`,
`_bestPracticeDescription`, `_element`, `_fixType` (`{ domSpec, helperText }` — the engine's own
remediation), `_severity`, `_noticeability`, `_tractability`, `_bestPracticeDetailsUrl`, and
`_bestPracticeStandards` (array of `{ id, name }` standard refs, sorted by name — nothing else).
Match standards by **id**, taken from `defaultStandardIds` in `continuum.conf.js`: WCAG 2.0
A/AA/AAA = `610`/`611`/`612`, WCAG 2.1 A/AA/AAA = `1387`/`1388`/`1389`, Section 508 = `1140`,
WCAG 2.0 A & AA Baseline = `1471`, SAP Standards = `1001235`.

### 4. Interpret and rank

Map each concern to a report severity from `_severity` (+ the Level A floor below). **The band
thresholds are this skill's own heuristic**, not a documented AMP scale: the SDK only passes
through the integer `severity` AMP returns for a best practice, and its range and meaning are not
documented in the SDK. Treat the bands as a ranking aid and keep the raw `_severity` visible
alongside the band when it matters. If AMP publishes a scale, update the thresholds here and in
the fixtures.

| `_severity` | band     |
| ----------- | -------- |
| `>= 8`      | critical |
| `6–7`       | serious  |
| `4–5`       | moderate |
| `<= 3`      | minor    |

- Floor at **serious** any concern whose `_bestPracticeStandards` includes a WCAG **Level A**
  standard (id `610` or `1387`), even if `_severity` is lower. State in the Problem line that the
  concern was floored. Order findings by band, then by raw `_severity` descending within a band.
- Call out **SAP Fiori** specifics: a concern whose `_bestPracticeStandards` includes id
  `1001235` is tagged `SAP/Fiori`.
- **Concrete fix:** ground it in `_fixType.helperText` / `_fixType.domSpec` when present, refined
  for the specific element/attribute, and cross-reference `_bestPracticeDetailsUrl`.
- **Guideline line:** cite the standard **names** from `_bestPracticeStandards` plus
  `_bestPracticeDescription` and the best-practice id — do not invent success-criterion numbers.

**Degraded mode (whole-run).** The catalog-derived fields (`_bestPracticeDescription`,
`_severity`, `_noticeability`, `_tractability`, `_bestPracticeDetailsUrl`,
`_bestPracticeStandards`) are populated only when the AMP best-practice catalog was reachable.
(`_fixType` is produced by Access Engine itself, so it is still present in a degraded run.)
Catalog reachability is a **per-run** property (fetched once per Cypress process), so it is
all-or-nothing across a single `concerns.json`: either every concern is enriched, or every concern
has these fields **null**. Degraded runs are also **unfiltered**: in an enriched run the SDK drops
every concern whose best practice has no matching standard in `defaultStandardIds`, but without the
catalog it cannot tell, so a degraded run can return **more** concerns than an enriched run of the
same view (some may not map to any configured standard). Say so in the report and treat extra
concerns as unverified. If the fields are null, continuum ran degraded — **mark the whole report
low-confidence**, rank each concern heuristically from `_bestPracticeId` + `_attribute` keywords
(label/name/role/value/keyboard → serious; contrast → moderate; advisory → minor), and recommend
re-running with the catalog reachable. Never present a degraded run as a confident PASS/FAIL.

**Zero concerns.** If a view has a dump entry with an empty `concerns` array, record it explicitly
as **PASS** — do not omit it or emit an empty report.

**Views that were requested but not dumped.** The generated spec uses `Cypress.skipAfterFail()`, so
if navigation or an assertion fails for view N of M, the remaining views are skipped and never get
a `concerns.json` entry. A missing entry is **not** a PASS. Always compare the requested view
labels against the `label`s in `concerns.json` (and treat a missing or empty `concerns.json` as
"every view missing"). Report each requested view with no entry as **NOT RUN** (include the Cypress
failure message, or the exit code if there is none), list them under a **Not run** heading, and
count them in the summary.

**A failed Cypress run is never a clean result.** If the exit code is non-zero, the run is
**INCOMPLETE** even if some views were dumped: report those views' findings as usual, but the
verdict can be neither PASS nor a complete FAIL — it is **INCOMPLETE**, with the failure reason.
Only a zero exit code **and** an entry for every requested view can yield PASS.

### 5. Emit the structured report (inline + file)

Order findings **most-severe first across all audited views**. One block per finding:

```
### <view> · <element/path> · <severity>[ · SAP/Fiori][ (low-confidence)]
- Guideline: <WCAG / Section 508 / SAP standard> — <best-practice name> (<bestPracticeDetailsUrl>)
- Problem: <what's wrong, naming the element + attribute>
- Fix: <concrete remediation, grounded in _fixType when present>
```

List clean views under a **Clean views** heading as PASS. A PASS only covers the data that existed
in the cluster: a list view with few or no resources exercises little (an empty list audits only the
empty state), so say that next to the PASS when you can tell, and never imply full coverage. End with a summary:

```
## Summary
- Views audited: <n> (<names>)
- critical: <n> · serious: <n> · moderate: <n> · minor: <n>
- Degraded run: yes (catalog unreachable — all severities inferred, low-confidence) | no
- Cluster data: existing resources only, read-only (namespace <ns> | n/a for cluster-scoped views)
- Views not run: none | <n> (<names> — NOT RUN: <reason>)
- Verdict: PASS (no critical/serious, every view run, exit code 0) | FAIL (<n> critical/serious) | INCOMPLETE (<n> views not run or Cypress failed — never PASS)
```

Write the full report to `accessibility-audit-reports/<view-slug>-<YYYY-MM-DD_HHMMSS>.md`
(create the dir; it is git-ignored). Print the path.

### 6. Clean up

Delete the generated `tests/accessibility/_audit.spec.js` and the temp dump dir. Never commit
either. Always delete the generated spec even if the run failed — a leftover `_audit.spec.js` is
otherwise picked up by the next run that has no `--spec` override — `npm run test:accesibility`,
`npm run test:local`, or `cypress run`/`cypress open` — because `_audit.spec.js` is listed in the
`specPattern` of `tests/integration/cypress.config.js` (it is git-ignored, so CI on a fresh
checkout is unaffected).

## Evaluation fixture

Two saved concern dumps (the shape step 3 reads) with their expected reports let you
**dry-validate** the interpretation without a cluster — each represents one Cypress run:

- `fixtures/sample-concerns.json` → `fixtures/expected-report.md` — an **enriched** run (catalog
  reachable): ranking, SAP/Fiori call-out, and a clean-view PASS.
- `fixtures/sample-concerns-degraded.json` → `fixtures/expected-report-degraded.md` — a
  **degraded** run (catalog unreachable): every catalog-derived field null (`_fixType` still
  present), unfiltered, whole report low-confidence.

To validate: treat a `fixtures/*.json` as the `concerns.json` from step 3, run steps 4–5 against
it, and compare the output to its expected report (ignore the timestamp): same ordering, same
severities, SAP/Fiori call-out where applicable, clean views shown as PASS, degraded runs flagged
low-confidence, matching counts/verdict.

This is a manual eval artifact — there is no automated test harness.

## Safety rule

### Cluster state: read-only

**Decision:** the skill never seeds data. It audits views against whatever already exists in the
user's cluster and namespace, and the generated spec performs **no** requests that change cluster state
— no namespace or resource creation, no form submission, no cleanup to do (opening a create form
to audit it is fine; never save it). This keeps the "only writes" claim below true and matches the
rule that state-changing operations only happen on explicit user action. The cost is coverage: a
namespace with no pods is audited as an empty list. If the user wants richer coverage, they should
point the skill at a namespace that already has resources (or create them themselves) — seeding
and teardown by the skill is **out of scope**.

### Source and files

Read-only toward Busola source. The skill's **only** writes are the temporary
`tests/accessibility/_audit.spec.js` (deleted after the run) and the timestamped report under
`accessibility-audit-reports/`. If the user asks you to apply a source fix after seeing the
report (e.g. "add the aria-label"), **stop and confirm explicitly** before editing any source
file, then make only the agreed change.

## Out of scope

- Authoring or redesigning a view — this audits an existing view.
- Auto-applying fixes to source without explicit confirmation.
- Re-implementing or extending the accessibility rule engine — @continuum owns the checks.
- Creating, seeding, or deleting cluster resources (namespaces, workloads) to get data to audit.
- Provisioning a cluster or Busola — a live environment is a precondition, not something this
  skill stands up.

The report is **advisory**. The contributor and reviewer remain responsible for the final UI.
