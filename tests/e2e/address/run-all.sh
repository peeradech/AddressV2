#!/usr/bin/env bash
# run-all.sh — Address module regression baseline (Mendix 10, React client): fresh DB → J1 (init data via the wizard)
#   → J2 (cascade + save rules) → J3 (active/edit) → J4 (import wizard, replaces the data twice).
#   tests/e2e/address/run-all.sh            restart the app on a fresh DB, then run all journeys
#   tests/e2e/address/run-all.sh --no-reset run against the app already on :8081 (J1.0 will fail if it is seeded)
set -uo pipefail
HERE=$(cd "$(dirname "$0")" && pwd); cd "$HERE/../../.."
[ "${1:-}" = "--no-reset" ] || bash "$HERE/stack/start-mx10.sh" | grep -E 'database:|HTTP' || { echo "STACK FAILED"; exit 2; }
rc=0
for j in j1-init j2-cascade j3-active-edit j4-import-wizard; do
  # J4 starts from an empty DB (J1–J3 leave data behind), so it gets a fresh one of its own
  if [ "$j" = j4-import-wizard ] && [ "${1:-}" != "--no-reset" ]; then bash "$HERE/stack/start-mx10.sh" | grep -E 'HTTP' || { echo "STACK FAILED"; exit 2; }; fi
  echo "== $j"; node "$HERE/$j.js" 2>&1 | grep -E '^\{|FAULT' | cut -c1-220; s=${PIPESTATUS[0]}
  echo "== $j exit=$s"; [ "$s" = 0 ] || rc=1
done
node -e '
const f=["j1","j2","j3","j4"].map(j=>require(process.argv[1]+"/"+j+"-result.json")).flat();
const known=f.filter(c=>c.knownDefect);
console.log(`SUMMARY checks ${f.filter(c=>c.ok).length}/${f.length} pass · known defects still present ${known.filter(k=>k.defectPresent).length}/${known.length}`);' "$HERE/shots/.."
exit $rc
