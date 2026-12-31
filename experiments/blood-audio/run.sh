#!/bin/sh
set -eu
cd "$(dirname "$0")"
here=$PWD
dir=$(mktemp -d "${TMPDIR:-/tmp}/selecta-blood.XXXXXXXX")
trap 'rm -rf "$dir"' EXIT
cp -R package.blood src "$dir/"
cd "$dir"
export BLOOD_TOOLCHAIN=local
PATH="$HOME/Library/Caches/DMX-Selecta/blood/toolchains/v0.0.29:$PATH"
blood --version
blood load .
blood build bands --emit cdylib --emit-header bands.h -o bands.dylib --release --offline
headers=${NODE_INCLUDE:-$(node -p "require('node:path').resolve(process.execPath,'../../include/node')")}
clang -O3 -bundle -undefined dynamic_lookup -I. -I"$headers" "$here/bridge.c" bands.dylib -Wl,-rpath,@loader_path -o bands.node
node "$here/test.js" "$dir/bands.node"
