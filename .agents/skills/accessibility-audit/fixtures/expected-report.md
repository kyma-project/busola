# Accessibility Audit — Expected Report (dry-validation oracle)

This is the report a correct run of the `accessibility-audit` skill must produce from
`sample-concerns.json` (an **enriched** run — the AMP catalog was reachable). It is the
comparison oracle for the skill's interpret/rank/emit logic (ignore the timestamp in the real
run's filename/header). Findings are ordered most-severe first across all audited views
(band first, then raw `_severity` descending within a band).

**Severity mapping used** (continuum `_severity` → report band):
`_severity >= 8` → **critical** · `6–7` → **serious** · `4–5` → **moderate** · `<= 3` → **minor**.
A concern whose `_bestPracticeStandards` includes a WCAG **Level A** standard (id `610` or
`1387`) is floored at **serious**. `SAP/Fiori` = standards include id `1001235`.

Fixture shape: standards are `{ id, name }` objects (as built by the Continuum SDK), so guideline
lines cite **standard names** and best-practice names — never success-criterion numbers, which
the data does not contain.

---

### Pods list · ui5-button#pod-restart · critical

- Guideline: WCAG 2.0 Level A, WCAG 2.1 Level A — Ensure interactive controls have an accessible name (best practice 220) — https://sap.levelaccess.net/public/standards/view_best_practice.php?best_practice_id=220
- Problem: The `<button>` inside `ui5-button#pod-restart` does not have an accessible name, so assistive technology cannot announce its purpose.
- Fix: Add an accessible name via `aria-label` or visible text content on the button. (Engine: "Add an accessible name to the button via an aria-label attribute or visible text content…")

### Pods list · ui5-page#pods-page region · serious · SAP/Fiori

- Guideline: SAP Standards, WCAG 2.1 Level AA — Ensure landmark regions are uniquely identifiable (best practice 711) — https://sap.levelaccess.net/public/standards/view_best_practice.php?best_practice_id=711
- Problem: The landmark `role="region"` is not uniquely identifiable to assistive technology; multiple regions become indistinguishable to screen-reader users.
- Fix: Provide `aria-label` or `aria-labelledby` on the region describing its purpose. (Engine: "Provide an aria-label or aria-labelledby on the region…")

### Pods list · ui5-input#pod-filter · serious

- Guideline: WCAG 2.0 Level A, WCAG 2.1 Level A — Ensure form fields have an associated label (best practice 143) — https://sap.levelaccess.net/public/standards/view_best_practice.php?best_practice_id=143
- Problem: The `<input>` inside `ui5-input#pod-filter` does not have an associated label. `_severity` is 4 (moderate), floored to **serious** because the best practice maps to WCAG Level A.
- Fix: Associate a visible label, or add `aria-label` / `aria-labelledby`, so assistive technology can announce the field's purpose. (Engine: "Associate the form field with a visible label, or add an aria-label / aria-labelledby attribute…")

### Pods list · ui5-table#pods-table th · moderate

- Guideline: WCAG 2.0 Level AA, WCAG 2.1 Level AA — Ensure sufficient text color contrast (best practice 455) — https://sap.levelaccess.net/public/standards/view_best_practice.php?best_practice_id=455
- Problem: The "Status" column header text (`#9b9b9b` on `#ffffff`) is below the 4.5:1 contrast minimum for normal text.
- Fix: Use a darker foreground token so the ratio reaches at least 4.5:1. (Engine: "Increase the text/background contrast ratio to at least 4.5:1…")

---

## Clean views

- **Cluster Overview** — No accessibility concerns found. **PASS.**

## Summary

- Views audited: 2 (Pods list, Cluster Overview)
- critical: 1 · serious: 2 · moderate: 1 · minor: 0
- Degraded run: no
- Cluster data: existing resources only, read-only (namespace default)
- Views not run: none
- Verdict: **FAIL** (3 critical/serious concerns present)
