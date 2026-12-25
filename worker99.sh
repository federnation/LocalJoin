#!/bin/bash
set -euo pipefail

name=qwen2.5-0.5b-instruct-q4_k_m.gguf
model="$HOME/LocalJoin-Models/$name"
if [[ ! -f "$model" ]];then model="$(dirname "$PWD")/CellExtra-Models/$name";fi
[[ -f "$model" && ! -L "$model" && $(stat -c %s "$model") == 491400032 ]] || exit 1
args=(--die-with-parent --new-session --unshare-all --unshare-user --disable-userns --cap-drop ALL --clearenv
 --ro-bind /usr /usr --tmpfs /usr/local --proc /proc --dev /dev --tmpfs /tmp
 --ro-bind "$PWD" /app --chdir /app --ro-bind "$model" /weights/model.gguf
 --setenv HOME /tmp --setenv PATH /usr/bin:/bin --setenv LJ_MODE private)
for p in /bin /sbin /lib /lib64;do
 if [[ -L $p ]];then args+=(--symlink "$(readlink "$p")" "$p");elif [[ -d $p ]];then args+=(--ro-bind "$p" "$p");fi
done
if [[ -f /etc/ld.so.cache ]];then args+=(--ro-bind /etc/ld.so.cache /etc/ld.so.cache);fi
if [[ -n "$LJ_LIB" ]];then
 args+=(--ro-bind "$LJ_LIB" /security/libgomp.so.1 --setenv LOCALJOIN_GOMP /security/libgomp.so.1)
fi
if [[ $LJ_SCAN == on ]];then
 args+=(--setenv LJ_SCAN on --ro-bind "$LJ_DB" /definitions --ro-bind "$LJ_BIN/clamscan" /security/clamscan)
 if [[ -n "$LJ_LIB" ]];then args+=(--ro-bind "$(dirname "$LJ_LIB")" /security/lib);fi
fi
exec "$LJ_BIN/bwrap" "${args[@]}" -- /usr/bin/node --disable-proto=throw --disallow-code-generation-from-strings worker99.cjs