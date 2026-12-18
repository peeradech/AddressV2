# RESUME.md

**Overwritten, never appended. Hard cap ~60 lines.** Append-only history lives in `checkpoints.md`.

## Where we are (2026-12-18)

Address module **3.0.0** for **Mendix 10.24.16**, React client on. Merged to `main` and pushed (fast-forward,
2026-12-18; the Mendix 9 version is commit d0cc75b). Package: `DIST/Address_Mx1024_v3.0.0.mpk`.

Done on this branch:
- Converted 9.24.2 → 10.24.16; Marketplace modules updated (Atlas 3, ExcelImporter 11, MxModelReflection 9,
  Data Widgets 3, Switch 4.3, Administration 4.5.0 by drop + install).
- Import wizard (popup, Atlas Wizard_Circle): templates → check → import, replaces all address data.
- English names (ProvinceEN / DistrictEN / SubDistrictEN) in grids and edit popups.
- Overview redesign: header, totals tiles, Data grid 2 tabs with filters, badges, icon buttons.
- React: Combo boxes with cascade on the edit popups; `OptimizedClient: Yes`; mxbuild 0 errors.
- E2E: `tests/e2e/address/run-all.sh` — J1–J4, 60/60 on the React build (fresh DB).

## How to build and test here (this Mac)

- mx / mxbuild 10.24.16 run in Docker through wrappers in `~/.mxcli/mxbuild/10.24.16.96987/modeler/`.
- `mxbuild --target=deploy` does not bundle the React client; `tests/e2e/address/stack/start-mx10.sh` runs
  rollup when `web/dist` is missing. Build from a clean rsync copy (see FINDINGS.md 2026-12-18).
- Model writes go through `./bin/exec.sh --commit-first <script>`; scripts are in `mdlsource/` (50–56 latest).

## Next actions, in order

1. Done: merged to `main`. Optionally delete the `mx10-upgrade` branch on GitHub.
2. Import `DIST/Address_Mx1024_v3.0.0.mpk` into a real host app once, to confirm the package outside this demo.
3. Known defects kept as baseline checks in J2: a padded postcode is truncated to 4 digits and saved; non-numeric
   or short postcodes ("AB12") are accepted. Fix in `ACT_SavePostcode` if wanted.
4. Data owner: 106 postcode rows in `address.xls` do not match a district/sub-district (the wizard lists them).
5. Open questions to the user: remove unused modules/widgets (MyFirstModule, old Dojo widget packages in
   `widgets/`); the "Active" switch label sits beside the switch, not above it.

## Waiting changes

none
