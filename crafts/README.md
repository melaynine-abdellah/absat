# Studios (FilmCraft and PhotoCraft)

Absat's video studio (`/video-editor`) and photo studio (`/editor`) are
[FilmCraft](https://github.com/storytold/filmcraft) and
[PhotoCraft](https://github.com/storytold/photocraft) (MIT / Apache-2.0), built to WebAssembly
and served from `frontend/public/crafts/<app>/`. `components/studio/CraftStudio.tsx` embeds them
in host mode (`?host=parent`): it sends the project's file to open and stores every save
through the existing media and project/template APIs.

The patches here restyle them for Absat (Noir palette, one orange accent, rounded spaced
panels, pill tabs, a new default layout in FilmCraft) and add what the embedding needs
(`?theme=`, `?lang=`, and a host bridge for PhotoCraft). The studios are English only.

## Names, logos and licenses

The studios show only Absat's name and logo: "Absat Video" and "Absat Photo", the Absat
wordmark and icon from `brand/` (copied over the upstream images by `build.sh`). The upstream
community links (website, Discord, GitHub, tutorials) are removed from the Home screens, the Help
menus and the About windows. The upstream NOTICE says its product names and logos are trademarks
outside the open-source license, so they must not appear in Absat.

The code itself stays under MIT OR Apache-2.0, which asks that the license texts and copyright
notice travel with every copy: `build.sh` puts `LICENSE-MIT`, `LICENSE-APACHE` and `NOTICE` in
`frontend/public/crafts/<app>/licenses/`. Keep them there.

The builds are not committed (about 50 MB each). To build them:

```bash
./crafts/build.sh            # clones into ../crafts-src, applies the patches, builds, copies
```

Needs Rust with the `wasm32-unknown-unknown` target, `wasm-bindgen-cli 0.2.129`, `trunk` and
`wasm-opt` (binaryen).

## Square corners

Absat's UI has no rounded corners. Both studios pin a fork of egui; `build.sh` checks out those two
commits next to the studios (`egui-399fc6e`, `egui-6efc317`) and applies `egui-absat.patch`, which
makes epaint draw every rectangle square. The studios' `Cargo.toml` patch the egui family to those
local copies, so the one change covers every panel, button, menu and window.
