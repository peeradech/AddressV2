
## 2026-11-26 — Running Mendix 9.24.2 on macOS via a Linux container
- macOS can't run mxbuild 9.24 (Linux-only build) and Studio Pro 9 is Windows-only; `mxcli docker run` needs Mendix 11.6.1+.
- Fix: `.devcontainer/Dockerfile` + `bin/mx-linux.sh` (debian bookworm arm64, Linux mxcli v0.33.1, ~/.mxcli mounted for the cached mxbuild 9.24.2.6130).
- mxcli v0.33.1 bug: `run --local` requires JDK 17 (ignores JAVA_HOME, rejects a JDK 11 dir relabelled 17) and runs the runtime on it too; the 9.24 runtime fails with "Incompatible java version: 17 ... Java 11 is required". Workaround: JDK 17's bin/java is a dispatcher (`.devcontainer/java-dispatch.sh`) sending the runtime launcher to JDK 11.
- Runtime binds 127.0.0.1 by default, so docker port publishing returns nothing; needs `--listen-addr 0.0.0.0`.
- Verified: `mx check` → 0 errors; `bin/mx-linux.sh run` → http://localhost:8080 returns 200 from macOS (HSQLDB, config Default).

## 2026-12-18 — Mendix 10.24 upgrade + import wizard (AddressV.10, branch mx10-upgrade)

- **`mx check` passed but mxbuild failed to compile Java** after the Marketplace updates: the old
  CommunityCommons 9 / ExcelImporter 8 JARs in `userlib/` (POI 4.1.1, PDFBox 2.0, xmlbeans 3.1) shadow the
  managed `vendorlib/` versions the new modules use. Fix: moved every `*.RequiredLib` JAR out of `userlib/`
  except `replication-1.0.6.jar`, which ExcelImporter 11.2.3 still ships there. Verified: mxbuild BUILD SUCCEEDED.
- **Mx 10 tooling on this Mac is Linux-only.** `~/.mxcli/mxbuild/10.24.16.96987/modeler/{mx,mxbuild}` are
  shell wrappers that docker-run the originals (`*.linux`); mxbuild uses the local image `local/mxbuild10-env`
  (.NET runtime-deps + Temurin 21). Without `DOTNET_EnableWriteXorExecute=0` mx spins at 100% CPU.
- **New `address.xls` (4 sheets) has data problems inside the file itself**: 106 postcode rows whose
  province/district/sub-district do not match the Sub district sheet, 24 duplicates, 5 rows without a postcode,
  3 inactive test rows (IT_test, ทดสอบ1, test). The wizard skips and lists them; it does not repair them.
- **M2EE start needs every constant passed** (`Could not find value for constant 'Address.FileDataLocation'`);
  Studio Pro fills in defaults, a bare M2EE start does not. `tests/e2e/address/stack/start-mx10.sh` passes it.
- Verified end to end on the 10.24.16 runtime, fresh HSQLDB: `tests/e2e/address/j4-import-wizard.js`, 23/23
  checks — counts match an independent xlrd profile of the file (77 / 928 / 7,436 / 7,534), second run replaces.

## 2026-12-18 — UI redesign (overview + import popup)

- `create or modify` with `Caption: ''` on an action button keeps the old caption (empty = "not set"). Icon-only buttons are done with CSS instead (`font-size: 0` on the button, icon restored), which also keeps the caption as the accessible name.
- A page-level `Class:` lands on the layout root, so padding there insets the whole layout (top bar included). Put page padding on a wrapper container.
- Atlas 3 has no glyphicon font: navigation items with `Icon: glyph …` render blank. Use `Atlas_Core.Atlas."<name>"`.
- `PopupHeight: 0` does not auto-size a popup; it renders short with a scrollbar. Fixed height 820 for the import wizard.
- Overlapping button captions made a click on "Edit" hit the next button; only the screenshot showed it (the data checks were green).
- j1–j3 journeys still select the legacy grid names (grid7, searchField8, …) removed when SNP_Address moved to Data grid 2; they need rewriting. j4 is the current journey (34/34).
