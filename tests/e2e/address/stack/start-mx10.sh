#!/usr/bin/env bash
# start-mx10.sh — run the mxbuild-built Address app (Mendix 10.24.16) for the e2e journeys, without Studio Pro.
#
# Why this exists: `mxcli docker run` needs Mendix >= 11.6.1 (PAD) and `mxcli run --local` needs 11.x, so neither
# runs this 9.24 project. This drives the plain Mendix runtime launcher over the M2EE admin API instead.
#
# What it runs: the Studio Pro build in ./deployment (model + web), COPIED to $RUN_DIR, against a NEW empty
# HSQLDB every start (named e2e<HHMMSS>; old ones are left behind in $RUN_DIR/data/database — nothing is deleted).
# Never touches Address.mpr or ./deployment. Re-run after a Studio Pro build to pick up a newer model.
#
# Needs: ~/.mxcli/runtime/9.24.2.6130 (mxcli caches it), JDK 21 at $JAVA_HOME21.
# App: http://localhost:8081  Admin API: 8091  Login: MxAdmin / Admin123! (set here, throwaway DB only)
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd); PROJ=$(cd "$HERE/../../../.." && pwd)
R=${RUN_DIR:-$HOME/.mxcli/address-e2e-run-mx10}
RT=$HOME/.mxcli/runtime/10.24.16.96987/runtime
JH=${JAVA_HOME21:-/Library/Java/JavaVirtualMachines/temurin-21.jdk/Contents/Home}/bin
ADMIN_PORT=${ADMIN_PORT:-8091}; APP_PORT=${APP_PORT:-8081}; PASS=mxtest-admin
AUTH=$(printf %s "$PASS" | base64)
api() { curl -s -X POST "http://127.0.0.1:$ADMIN_PORT/" -H 'Content-Type: application/json' -H "X-M2EE-Authentication: $AUTH" -d "$1"; echo; }
JAVA() { if [ "$(uname -m)" = arm64 ] && file "$JH/java" | grep -q x86_64; then arch -x86_64 "$JH/java" "$@"; else "$JH/java" "$@"; fi; }

# stop a previous run
if [ -f "$R/runtime.pid" ] && kill -0 "$(cat "$R/runtime.pid")" 2>/dev/null; then
  api '{"action":"shutdown"}' >/dev/null || true; sleep 3; kill "$(cat "$R/runtime.pid")" 2>/dev/null || true; sleep 2
fi
# fresh copy of the build (cp over, never delete)
mkdir -p "$R/data/files" "$R/data/tmp" "$R/log" "$R/tools"
# React client: mxbuild --target=deploy writes web/rollup.config.mjs but leaves the bundle (web/dist) to
# Studio Pro's run step. Without it the app is a blank page (404 on dist/index.js), so bundle it here.
WEB="${DEPLOY_DIR:-$PROJ/deployment}/web"
if [ -f "$WEB/rollup.config.mjs" ] && [ ! -f "$WEB/dist/index.js" ]; then
  ROLLUP="$HOME/.mxcli/mxbuild/10.24.16.96987/modeler/tools/node/node_modules/rollup/dist/bin/rollup"
  (cd "$WEB" && NODE_ENV=production node "$ROLLUP" -c >/dev/null 2>&1) || { echo "rollup bundle failed"; exit 1; }
  echo "bundled React client: $(ls "$WEB/dist" | wc -l | tr -d ' ') files"
fi
cp -R "${DEPLOY_DIR:-$PROJ/deployment}/model" "${DEPLOY_DIR:-$PROJ/deployment}/web" "$R/"
[ -f "$R/tools/MkDb.class" ] || "$JH/javac" -d "$R/tools" "$HERE/MkDb.java" 2>/dev/null || (cd "$R/tools" && arch -x86_64 "$JH/javac" -d . "$HERE/MkDb.java")
DB=e2e$(date +%Y%m%d%H%M%S); mkdir -p "$R/data/database/hsqldb/$DB"; echo "database: $DB"
JAVA -cp "$RT/bundles/org.hsqldb.hsqldb.2.7.4.jar:$R/tools" MkDb "$R/data/database/hsqldb/$DB/$DB"

cd "$R"
MX_INSTALL_PATH="$(dirname "$RT")" M2EE_ADMIN_PORT=$ADMIN_PORT M2EE_ADMIN_PASS=$PASS nohup bash -c "$(declare -f JAVA); JH='$JH'; JAVA -Djava.net.preferIPv4Stack=true -Dfile.encoding=UTF-8 -Djava.io.tmpdir='$R/data/tmp' -cp '$RT/launcher/runtimelauncher.jar' com.mendix.container.boot.Main '$R'" > "$R/log/runtime.log" 2>&1 &
echo $! > "$R/runtime.pid"
for i in $(seq 1 60); do curl -s -o /dev/null "http://127.0.0.1:$ADMIN_PORT/" && break; sleep 1; done
api "{\"action\":\"update_appcontainer_configuration\",\"params\":{\"runtime_port\":$APP_PORT,\"runtime_listen_addresses\":\"*\"}}"
api "{\"action\":\"update_configuration\",\"params\":{\"BasePath\":\"$R\",\"RuntimePath\":\"$RT\",\"DTAPMode\":\"D\",\"DatabaseType\":\"HSQLDB\",\"DatabaseName\":\"$DB\",\"ApplicationRootUrl\":\"http://localhost:$APP_PORT/\",\"ScheduledEventExecution\":\"NONE\",\"MicroflowConstants\":{\"Address.FileDataLocation\":\"address/data/address.xls\",\"CommunityCommons.MergeMultiplePdfs_MaxAtOnce\":\"10\",\"ExcelImporter.EnableExternalEntities\":\"False\",\"ExcelImporter.ParseEmptyCells\":\"False\"}}}"
api "{\"action\":\"create_log_subscriber\",\"params\":{\"name\":\"filelog\",\"type\":\"file\",\"autosubscribe\":\"INFO\",\"filename\":\"$R/log/m2ee.log\",\"max_size\":10485760,\"max_rotation\":2}}"
out=$(api '{"action":"start"}'); echo "start: $out"
if echo "$out" | grep -q '"result":3'; then api '{"action":"execute_ddl_commands"}'; api '{"action":"start"}'; fi
api '{"action":"create_admin_user","params":{"password":"Admin123!"}}'
api '{"action":"runtime_status"}'
code=$(curl -s -o /dev/null -w "%{http_code}" "http://localhost:$APP_PORT/"); echo "HTTP $code on :$APP_PORT"
[ "$code" = 200 ]
