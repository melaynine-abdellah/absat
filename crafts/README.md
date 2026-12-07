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

The builds are not committed (about 50 MB each). To build them:

```bash
./crafts/build.sh            # clones into ../crafts-src, applies the patches, builds, copies
```

Needs Rust with the `wasm32-unknown-unknown` target, `wasm-bindgen-cli 0.2.129`, `trunk` and
`wasm-opt` (binaryen).
