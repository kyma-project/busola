# Accessibility Audit — Expected Report (dry-validation oracle)

This is the report a correct run of the `accessibility-audit` skill must produce from
`sample-concerns.json` (an **enriched** run — the AMP catalog was reachable). It is the
comparison oracle for the skill's interpret/rank/emit logic (ignore the timestamp in the real
run's filename/header). Findings are ordered most-severe first across all audited views.

**Severity mapping used** (continuum `_severity` → report band):
`_severity >= 8` → **critical** · `6–7` → **serious** · `4–5` → **moderate** · `<= 3` → **minor**.
WCAG Level A name/role/value and keyboard blockers are floored at **serious**.

---

### Pods list · ui5-button#pod-restart · critical

- Guideline: WCAG 2.1 Level A — 4.1.2 Name, Role, Value (best practice 220) — https://sap.levelaccess.net/public/standards/view_best_practice.php?best_practice_id=220
- Problem: The `<button>` inside `ui5-button#pod-restart` has no accessible name, so assistive technology cannot announce its purpose.
- Fix: Add an accessible name via `aria-label` or visible text content on the button. (Engine: "Add an accessible name to the button via an aria-label attribute or visible text content…")

### Pods list · ui5-page#pods-page region · serious · SAP/Fiori

- Guideline: SAP Standards — Landmark regions (id 1001235) + WCAG 2.1 Level AA — 1.3.1 Info and Relationships (best practice 711) — https://sap.levelaccess.net/public/standards/view_best_practice.php?best_practice_id=711
- Problem: The landmark `role="region"` is not uniquely identifiable; multiple regions become indistinguishable to screen-reader users. Flagged under SAP Fiori landmark guidance.
- Fix: Provide `aria-label` or `aria-labelledby` on the region describing its purpose. (Engine: "Provide an aria-label or aria-labelledby on the region…")

### Pods list · ui5-table#pods-table th · moderate

- Guideline: WCAG 2.1 Level AA — 1.4.3 Contrast (Minimum) (best practice 455) — https://sap.levelaccess.net/public/standards/view_best_practice.php?best_practice_id=455
- Problem: The "Status" column header text (`#9b9b9b` on `#ffffff`) is below the 4.5:1 contrast minimum for normal text.
- Fix: Use a darker foreground token so the ratio reaches at least 4.5:1. (Engine: "Increase the text/background contrast ratio to at least 4.5:1…")

---

## Clean views

- **Cluster Overview** — No accessibility concerns found. **PASS.**

## Summary

- Views audited: 2 (Pods list, Cluster Overview)
- critical: 1 · serious: 1 · moderate: 1 · minor: 0
- Degraded run: no
- Verdict: **FAIL** (critical/serious concerns present)
