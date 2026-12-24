#!/usr/bin/env bash
set -eu
root=$(cd "$(dirname "$0")/.." && pwd)
src=$(cd "${1:?Pass the local stellarium-web-engine source directory}" && pwd)
make -C "$src" js
dest="$root/web/assets/engine"
mkdir -p "$dest"
cp "$src"/build/stellarium-web-engine.{js,wasm} "$dest/"
cp "$src/LICENSE-AGPL-3.0.txt" "$dest/"
git -C "$src" rev-parse HEAD > "$dest/SOURCE_REVISION"
sed -i 's/^engine = .*/engine = "stellarium"/' "$root/web/assets/xunxing.config.toml"
