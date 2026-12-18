# Address

Thai address master data for Mendix: provinces, districts, sub-districts and postcodes, in Thai and English,
with an import wizard that loads them from one Excel file.

**Version 3.0.0 — Mendix 10.24 (React client).** Package: `DIST/Address_Mx1024_v3.0.0.mpk`.
Earlier releases for Mendix 9 are kept in `DIST/` (`Address_Mx924_v2.1.0.mpk` and older).

## What is in the module

**Entities**

| Entity | Main attributes | Linked to |
|---|---|---|
| Province | ProvinceCode, Province (TH), ProvinceEN, IsActive | — |
| District | DistrictCode, District (TH), DistrictEN, IsActive | Province |
| SubDistrict | SubDistrictCode, SubDistrict (TH), SubDistrictEN, IsActive | Province, District |
| Postcode | Postcode, Remark, IsActive | Province, District, SubDistrict |

**Pages and snippets to use in your app** (folder `__USE_ME`)

- `SNP_Address` — the four master-data tabs: Data grid 2 tables with filters (text, and Province / District
  drop-downs), New / Edit / Activate-Deactivate, English-name columns and Active/Inactive badges.
- `SNP_Initiate_Button` — the **Import address data** button that opens the import wizard.
- `__USE_ME/Example/MasterData_Overview` — an example page: header, totals tiles, the button and the tabs.
- Edit popups `Province_NewEdit`, `District_NewEdit`, `SubDistrict_NewEdit`, `Postcode_NewEdit`. The postcode
  popup cascades Province → District → Sub district (Combo boxes; only active rows; changing a parent clears
  its children) and refuses duplicates and empty fields on Save.

## Importing the data

Users with the `Address.Administrator` role press **Import address data** and follow the wizard (a popup):

1. **Excel template** — creates the four ExcelImporter templates (Province, District, Sub district, Postcode;
   one per sheet). Done once; the wizard opens at step 2 when they exist.
2. **Import data** — **Check file** reads the Excel file and shows how many rows are ready per sheet and which
   rows will be skipped, and why (inactive/test rows, a district or sub-district that does not match, duplicates,
   postcodes without a value). Nothing changes until **Import data**, which asks for confirmation and then
   **replaces all address data** with the checked rows.
3. **Done** — shows the imported counts; **Finish** returns to the overview.

The data file ships in `resources/address/data/address.xls` (sheets: Province, District, Sub district, Postcode;
Thai and English names, an "Active" column with ใช่ / Yes).

## Dependencies

Mendix **10.24** or later, with the **React client** (`OptimizedClient: Yes`) or Migration mode.

| Marketplace content | Version used |
|---|---|
| Excel Importer | 11.2.3 |
| Mx Model Reflection | 9.1.0 |
| Community Commons | 11.5.2 |
| Atlas Core | 3.22.1 |
| Data Widgets (Data grid 2, Combo box, filters) | 3.11.11 |
| Switch (widget) | 4.3.0 |
| Nanoflow Commons | 5.2.1 |

## Configuration

1. Import `DIST/Address_Mx1024_v3.0.0.mpk` and the dependencies above.
2. Give your administrator user role the module role `Address.Administrator`; it sees the pages and runs the
   wizard. `Address.User` is for read access in your own pages.
3. Constant `Address.FileDataLocation` — path of the Excel file under `resources/`
   (default `address/data/address.xls`). On a server deployment, set it explicitly.
4. Place `SNP_Address` and `SNP_Initiate_Button` on a page of your own, or link to the example page.

Styling ships with the module (`themesource/address/web/main.scss`, classes prefixed `addr-`) and uses the
host app's Atlas variables, so it follows your brand colours.

## Upgrading from 2.x (Mendix 9)

- The two buttons "Initiate excel template" / "Initiate data" are replaced by the import wizard.
- New attributes `ProvinceEN`, `DistrictEN`, `SubDistrictEN`.
- Classic data grids and reference selectors are replaced by Data grid 2 and Combo boxes (React client).
- `Province_Select` was removed (nothing used it).

## Development

The model is changed with `mxcli` scripts in `mdlsource/` (see `CLAUDE.md`). Browser tests are in
`tests/e2e/address/`: `run-all.sh` starts the app on a fresh database and runs four journeys (initial data,
postcode cascade and save rules, active/edit, import wizard); 60/60 pass on 10.24.16. Notes from the upgrade
are in `FINDINGS.md`.
