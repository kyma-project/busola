# Accessibility Audit — Expected Report, DEGRADED run (dry-validation oracle)

This is the report a correct run must produce from `sample-concerns-degraded.json`, where the AMP
best-practice catalog was **unreachable**. In that case every catalog-derived field
(`_bestPracticeDescription`, `_severity`, `_noticeability`, `_tractability`,
`_bestPracticeDetailsUrl`, `_bestPracticeStandards`) is null. `_fixType` comes from Access Engine
itself, so it is still present. The SDK also skips its "no matching standard" filter in this mode,
so a degraded run can list more concerns than an enriched run of the same view; flag that in the
report. Catalog reachability is per-run, so the **whole report** is
low-confidence and ranks are inferred from `_bestPracticeId` + `_attribute` keywords
(label/name/role/value/keyboard → serious; contrast → moderate; advisory → minor).

---

### Deployments list · ui5-input#deploy-search · serious (low-confidence)

- Guideline: best practice 143 — standards, best-practice name and details URL unavailable (degraded run)
- Problem: The search `<input>` does not have an associated label. Catalog data was unavailable this run, so severity is inferred from best-practice id 143 + "does not have an associated label".
- Fix: Associate a visible label, or add `aria-label` / `aria-labelledby`, so assistive technology can announce the field's purpose. (Engine: "Associate the form field with a visible label, or add an aria-label / aria-labelledby attribute…") Re-run with the AMP catalog reachable for an engine-backed severity.

### Deployments list · ui5-table#deploys-table th · moderate (low-confidence)

- Guideline: best practice 455 — standards, best-practice name and details URL unavailable (degraded run)
- Problem: The "Status" column header text (`#9b9b9b` on `#ffffff`) appears below the 4.5:1 contrast minimum. Severity inferred from "contrast ratio … below 4.5:1".
- Fix: Use a darker foreground token so the ratio reaches at least 4.5:1. (Engine: "Increase the text/background contrast ratio to at least 4.5:1…") Re-run with the AMP catalog reachable to confirm.

---

## Summary

- Views audited: 1 (Deployments list)
- critical: 0 · serious: 1 · moderate: 1 · minor: 0 (all low-confidence)
- Degraded run: **yes** (catalog unreachable — all severities inferred)
- Cluster data: existing resources only, read-only (namespace default)
- Note: degraded runs are unfiltered (no standards-based filtering), so concerns may not all map to a configured standard
- Views not run: none
- Verdict: **FAIL (low-confidence)** — re-run with the AMP best-practice catalog reachable to confirm
