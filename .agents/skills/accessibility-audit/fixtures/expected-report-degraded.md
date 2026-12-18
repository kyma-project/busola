# Accessibility Audit — Expected Report, DEGRADED run (dry-validation oracle)

This is the report a correct run must produce from `sample-concerns-degraded.json`, where the AMP
best-practice catalog was **unreachable**, so every concern's enrichment (`_severity`,
`_bestPracticeStandards`, `_fixType`) is null. Catalog reachability is per-run, so the **whole
report** is low-confidence and ranks are inferred from `_bestPracticeId` + `_attribute` keywords
(label/name/role/value/keyboard → serious; contrast → moderate; advisory → minor).

---

### Deployments list · ui5-input#deploy-search · serious (low-confidence)

- Guideline: best practice 143 (form field label) — https://sap.levelaccess.net/public/standards/view_best_practice.php?best_practice_id=143 — standard refs unavailable (degraded run)
- Problem: The search `<input>` has no associated label. Enrichment was unavailable this run, so severity is inferred from the best-practice id + "does not have an associated label".
- Fix: Associate a `<label>` / `aria-label` / `aria-labelledby` with the input. Re-run with the AMP catalog reachable for an engine-backed severity and fix.

### Deployments list · ui5-table#deploys-table th · moderate (low-confidence)

- Guideline: best practice 455 (text contrast) — https://sap.levelaccess.net/public/standards/view_best_practice.php?best_practice_id=455 — standard refs unavailable (degraded run)
- Problem: The "Status" column header text (`#9b9b9b` on `#ffffff`) appears below the 4.5:1 contrast minimum. Severity inferred from "contrast ratio … below 4.5:1".
- Fix: Use a darker foreground token so the ratio reaches at least 4.5:1. Re-run with the AMP catalog reachable to confirm.

---

## Summary

- Views audited: 1 (Deployments list)
- critical: 0 · serious: 1 · moderate: 1 · minor: 0 (all low-confidence)
- Degraded run: **yes** (catalog unreachable — all severities inferred)
- Verdict: **FAIL (low-confidence)** — re-run with the AMP best-practice catalog reachable to confirm
