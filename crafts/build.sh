#!/usr/bin/env bash
# Build FilmCraft and PhotoCraft for Absat and copy them into frontend/public/crafts.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
repo="$(dirname "$here")"
src="${CRAFTS_SRC:-$repo/../crafts-src}"
mkdir -p "$src"

checkout() { # name url rev
  if [ ! -d "$src/$1" ]; then git clone --quiet "$2" "$src/$1"; fi
  git -C "$src/$1" checkout --quiet --force "$3"
  git -C "$src/$1" apply "$here/$1-absat.patch"
}

checkout filmcraft https://github.com/storytold/filmcraft.git "$(cat "$here/filmcraft.rev")"
checkout photocraft https://github.com/storytold/photocraft.git "$(cat "$here/photocraft.rev")"

(cd "$src/filmcraft" && cargo xtask web)
(cd "$src/photocraft/apps/photocraft-web" && trunk build --release)  

out="$repo/frontend/public/crafts"
rm -rf "$out/filmcraft" "$out/photocraft"
mkdir -p "$out/filmcraft" "$out/photocraft"
cp -R "$src/filmcraft/target/web/dist/." "$out/filmcraft/"
cp -R "$src/photocraft/dist/web/." "$out/photocraft/"
# Loading screens on Absat's background
sed -i.bak 's/background: #1b1c1f;/background: #090D0C;/' "$out/filmcraft/index.html"
sed -i.bak 's/background: #262626;/background: #090D0C;/' "$out/photocraft/index.html"
rm -f "$out"/*/index.html.bak
# Absat's Arabic face for PhotoCraft's text (its script fallback and font menus)
mkdir -p "$out/photocraft/fonts/alakhbar"
cp "$repo/frontend/public/fonts/Alakhbar-Regular.ttf" "$repo/frontend/public/fonts/Alakhbar-Bold.ttf" "$out/photocraft/fonts/alakhbar/"
cat > "$out/photocraft/fonts/manifest.txt" <<'MANIFEST'
# family | style | file | scripts
Alakhbar | Regular | fonts/alakhbar/Alakhbar-Regular.ttf | Arab
Alakhbar | Bold | fonts/alakhbar/Alakhbar-Bold.ttf | Arab
MANIFEST
echo "crafts: built into $out"
