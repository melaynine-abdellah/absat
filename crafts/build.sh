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
# PhotoCraft's shared libraries, with Absat's theme names (its Cargo.toml patches them in)
checkout craft-libs https://github.com/storytold/craft-libs.git "$(cat "$here/craft-libs.rev")"

# The egui family both studios pin, with square corners (their Cargo.toml patches point here)
for rev in 399fc6e0ea65059e37de680f11ebbd177bf7d4ff 6efc317490d9aaac118cd7a2bc9471b0a2eca96d; do
  d="$src/egui-${rev:0:7}"
  if [ ! -d "$d" ]; then git clone --quiet https://github.com/storytold/egui.git "$d"; fi
  git -C "$d" checkout --quiet --force "$rev"
  git -C "$d" apply "$here/egui-absat.patch"
done

# Absat's logo and icon in place of the upstream ones (the studios show no other brand)
b="$here/brand"
cp "$b/absat-logo-white.png" "$b/absat-logo-orange.png" "$src/filmcraft/docs/brand/"
cp "$b/absat-icon-128.png" "$src/filmcraft/assets/app-icon/hicolor/128x128/apps/ai.storyteller.filmcraft.png"
cp "$b/absat-icon-128.png" "$src/filmcraft/apps/filmcraft-web/web/favicon.png"
cp "$b/absat-icon-128.png" "$src/photocraft/assets/app-icon/hicolor/128x128/apps/ai.storyteller.photocraft.png"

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
cp "$here/brand/absat-icon-128.png" "$out/photocraft/favicon.png"
# The MIT/Apache terms require the license texts and copyright notice to travel with the copies
for app in filmcraft photocraft; do
  mkdir -p "$out/$app/licenses"
  cp "$src/$app/LICENSE-MIT" "$src/$app/LICENSE-APACHE" "$src/$app/NOTICE" "$out/$app/licenses/"
done
# Absat's Arabic face for PhotoCraft's text (its script fallback and font menus)
mkdir -p "$out/photocraft/fonts/alakhbar"
cp "$repo/frontend/public/fonts/Alakhbar-Regular.ttf" "$repo/frontend/public/fonts/Alakhbar-Bold.ttf" "$out/photocraft/fonts/alakhbar/"
cat > "$out/photocraft/fonts/manifest.txt" <<'MANIFEST'
# family | style | file | scripts
Alakhbar | Regular | fonts/alakhbar/Alakhbar-Regular.ttf | Arab
Alakhbar | Bold | fonts/alakhbar/Alakhbar-Bold.ttf | Arab
MANIFEST
echo "crafts: built into $out"
