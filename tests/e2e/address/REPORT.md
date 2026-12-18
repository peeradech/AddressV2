# Address module — picker regression baseline (2026-11-25)

**Scope:** à-la-carte assurance, Track B (`existing-app-assurance.md`). No model changes: `Address.mpr` md5 `941e37cb…` before and after.
**Build tested:** the Studio Pro build in `deployment/` (model built 2024-06-07 11:22:56, after the last `.mpr` save at 11:22:02;
contains the `Postcode Sync` template and `resources/address/data/address.xlsx`), Mendix 9.24.2.6130, fresh HSQLDB per run, as MxAdmin.
**How it runs:** `tests/e2e/address/run-all.sh` (starts the app via `stack/start-mx9.sh`, then J1 → J2 → J3).
`mxcli docker run` / `run --local` cannot run this project (they need Mendix ≥ 11.6.1 / 11.x).

## Result

| Run | Checks | Known defects still present |
|---|---|---|
| 1 — cold, fresh DB, J1+J2+J3 | **26 / 26 pass** | 2 / 2 |
| 2 — warm, same DB, J2+J3 again | **20 / 20 pass** | 2 / 2 |
| Broken control — J2 expecting `'Postcode is a duplicate.'` | fails at J2.11 only, exit 1 ✔ | — |

**Denominator.** The admin screen has 26 actions + 6 cascading reference selectors.
Exercised: Step 1, Step 2 (×2), Postcode New / Save / Cancel / Edit, Province + District Active/Inactive, District + Sub district
+ Postcode grid search, all 3 Postcode-popup selectors (cascade, parent change, inactive filtering) — **13 of 26 actions, 3 of 6 selectors**.
**Not exercised:** Province / District / Sub district New + Save (their `ACT_Save*` validations), Sub district + Postcode
Active/Inactive, Province grid search, the 3 selectors on `District_NewEdit` / `SubDistrict_NewEdit`, the `User` role (it cannot open
the page; no cross-role check was run), paging.

**Data rung caveat.** Counts are the classic grid's paging total ("1 to 20 of N"), not a database query: Mendix 9 has no
M2EE OQL action and HSQLDB is locked by the runtime. A second widget cross-checks each option list (picker options = the filtered grid).

## What the picker does today (proven)

- Province lists all 77; District and Sub district stay empty until their parent is chosen (J2.1–2.3).
- Options narrow correctly: Bangkok → 50 districts, พระนคร → 12 sub-districts, each equal to the filtered grid (J2.5–2.6).
- **Changing the Province clears District and Sub district**, so a mismatched address cannot be saved from the UI (J2.7–2.8).
- Empty Save shows all four messages inline and keeps the popup open (J2.9); an exact duplicate is refused with "Postcode is duplicate." (J2.11).
- Inactive Province / District are hidden from the picker (J3.2, J3.5); Edit opens with the row's values selected (J3.7).
- Import: 77 / 928 / 7,521 / 7,521 rows; a second Step 2 says "Already to import address." and changes nothing (J1.3–1.5).

## Findings

| # | Sev | Finding | Evidence |
|---|---|---|---|
| F1 | **High** | **Postcode format is not validated.** `ACT_SavePostcode` only checks "not empty", so `AB12` and 4-digit codes save. | J2.13 (`known-defect`) |
| F2 | **High** | **Padded input is silently truncated.** `Postcode` is `String(5)`, so the input has `maxlength=5`: pasting `" 95007 "` keeps `" 9500"`, the trim stores **`9500`**, and the duplicate rule then misses the real `95007`. | J2.12, `probe7-dup-trim.js`, `shots/j2-short-postcode-1280.png` |
| F3 | Medium | **Unusable at phone width.** At 390px the page lays out ~1,100px wide: the title, the Step buttons and most grid columns are off-screen. | `shots/look-*-390.png` (Step 2 right edge x=1100 at 390) |
| F4 | Medium | **The server does not check hierarchy consistency.** `ACT_SavePostcode` never checks that District ∈ Province ∈ Sub district. Only the UI cascade (J2.7) prevents a mismatch, so an import, API or other page could store one. | model read of `ACT_SavePostcode` |
| F5 | Low | **Step 2 gives no feedback.** It runs ~16–25s in the background with no success message. Clicking it before Step 1 finishes fails with the ExcelImporter message "No template selected for this file". | J1.2; first probe run |
| F6 | Low | At 1280px the Step 2 button sits flush with the right edge (under the dev toolbar), with no gap between the Step buttons. | `shots/look-overview-1280.png` |
| F7 | Nit | The message "Please select a **SubDistrict**." doesn't match the field label "Sub district" or the other messages. | J2.9 |
| F8 | Nit | `Address.User` has `create` on `Province` with no page that uses it (read-only would do). | model `DESCRIBE ENTITY` |
| F9 | Nit | The classic Postcode grid's text search keeps showing stale rows when it returns 0–1 hits; only the paging count updates. | observed in probe runs |

**Withdrawn:** an early model-read suspicion that the re-import guard could never fire (it checks a different name than it
creates) was **wrong**. J1.4–1.5 prove it fires; `GetFileContentsFromResource` renames the document to its resource path.
