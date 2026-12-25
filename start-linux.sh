#!/bin/bash
set -euo pipefail
umask 077
export PATH=/usr/bin:/bin
unset NODE_OPTIONS NODE_PATH LD_PRELOAD LD_LIBRARY_PATH
cd "$(dirname "$0")"
node launch.cjs --check >&2
[[ ${1:-} != --check ]] || exit 0
[[ $EUID != 0 ]] || { echo "Use a non-root desktop account."; exit 1; }
base="$HOME/.local/share/localjoin98"
mkdir -p "$base" "$HOME/LocalJoin-Models"
[[ $(realpath "$base") == "$base" && $(realpath "$HOME/LocalJoin-Models") == "$HOME/LocalJoin-Models" ]] || exit 1
export LJ_BASE="$base"
if [[ -d "$base/tools" ]];then
 export LJ_BIN="$base/tools/usr/bin"
 export LJ_LIB=$(find "$base/tools/usr/lib" -name libgomp.so.1 -print -quit)
else
 export LJ_BIN=/usr/bin LJ_LIB=''
fi
for tool in bwrap;do
 [[ -x "$LJ_BIN/$tool" ]] || { echo "Run bash install-security.sh first. Missing $tool.";exit 1; }
done
if [[ ${1:-} == --security-check ]];then exec node host98.cjs --self-test;fi
export LJ_SCAN=off
if [[ ${1:-} == --worker99 && ${2:-} == scan ]]; then export LJ_SCAN=on;fi
export LJ_DB="$base/db"
if [[ "$LJ_BIN" == /usr/bin ]];then export LJ_DB=/var/lib/clamav;fi
if [[ ${1:-} == --worker99 ]];then exec /bin/bash worker99.sh;fi
exec node host98.cjs "$@"