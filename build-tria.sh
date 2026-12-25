#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
flags=(-std=gnu17 -O3 -Wall -Wextra -Werror -Wno-missing-braces)
case "${1:-linux}" in
  linux)
    gcc "${flags[@]}" loader143.c -o loader-linux -pthread -lcrypto -lm
    gcc "${flags[@]}" kernel143.c -o kernel-check -pthread -lcrypto -lm
    ;;
  windows)
    x86_64-w64-mingw32-gcc-posix "${flags[@]}" loader143.c -o loader.exe -static -lbcrypt
    x86_64-w64-mingw32-gcc-posix "${flags[@]}" kernel143.c -o kernel-check.exe -static -lbcrypt
    ;;
  *) echo 'Usage: bash build-tria.sh [linux|windows]' >&2; exit 2 ;;
esac
node prepare-source.cjs

