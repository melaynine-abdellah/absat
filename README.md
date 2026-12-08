<p align="center">
  <img src="docs/assets/banner.svg" alt="Absat: a media production platform in French and Arabic, with templates, video and photo studios, transcription, dubbing and AI" width="100%">
</p>

<p align="center"><b>English</b> · <a href="README.fr.md">Français</a></p>

<p align="center">
  <a href="#tour"><b>Video tour</b></a> ·
  <a href="#glance"><b>At a glance</b></a> ·
  <a href="#architecture"><b>Architecture</b></a> ·
  <a href="#roles"><b>Roles</b></a> ·
  <a href="#studios"><b>Studios</b></a> ·
  <a href="#design"><b>Design</b></a> ·
  <a href="#notes"><b>Engineering notes</b></a> ·
  <a href="#run"><b>Run it</b></a>
</p>

Absat is a production tool for a newsroom's media team. Designers build templates, editors turn them into
visuals and videos, and the AI tools fill the gaps: speech to text, translation into Arabic, dubbing with a cloned
voice, live translation from the microphone, vertical clips cut from a long video, and a writing assistant. Every
screen is in French and Arabic (right to left), in a light and a dark theme. A video studio and a photo studio,
compiled from Rust to WebAssembly, run inside the browser.

<p align="center">
  <img src="docs/assets/previews/landing.gif" alt="The landing page: isometric line drawings, the production chain, the comparison and the FAQ" width="100%">
</p>

<a id="tour"></a>

## <img src="docs/assets/icons/play.svg" width="26" align="top"> Video tour

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/assets/previews/workspace.gif" width="100%"><br><b>Workspace</b><br><sub>The day's work, the latest projects and quick access to every tool</sub><br><a href="media/videos/workspace.mp4">▶ Full video · 5 s</a></td>
    <td align="center" width="33%"><img src="docs/assets/previews/studios.gif" width="100%"><br><b>Studios</b><br><sub>The video studio playing a sequence, then the photo studio with an image open</sub><br><a href="media/videos/studios.mp4">▶ Full video · 9 s</a></td>
    <td align="center" width="33%"><img src="docs/assets/previews/transcription.gif" width="100%"><br><b>Transcription</b><br><sub>Upload a recording, get the text with its timings</sub><br><a href="media/videos/transcription.mp4">▶ Full video · 3 s</a></td>
  </tr>
</table>

<p align="center"><a href="media/videos/tour.mp4"><b>▶ The whole tour · 39 s</b></a> · <a href="media/videos/landing.mp4"><b>▶ Landing page · 21 s</b></a></p>

<sub>Recorded by script against a local copy with test accounts. See <a href="#recording">how</a>.</sub>

<a id="glance"></a>

## <img src="docs/assets/icons/grid.svg" width="26" align="top"> At a glance

<img src="docs/assets/glance.svg" alt="14 Django apps, 88 URL routes, 3 roles, 16 pages, French and Arabic, 2 studios in WebAssembly, 6 speech and AI tools, 1 accent colour" width="100%">

<a id="architecture"></a>

## <img src="docs/assets/icons/network.svg" width="26" align="top"> Architecture

<img src="docs/assets/architecture.svg" alt="The Next.js app and the studios talk to a Django REST API of 14 apps, which calls the speech and AI engines and stores data in MySQL and media storage; APScheduler runs the background jobs" width="100%">

<details>
<summary><b>The tools in text</b></summary>

| Tool | What it does | Built with |
| --- | --- | --- |
| Transcription | Speech to text with timings, from an upload | faster-whisper |
| Translation | Text into Arabic, French or English | deep-translator |
| Dubbing | Transcribe, translate, then speak the result in another language | faster-whisper, deep-translator, edge-tts |
| Voice cloning | Dub with the speaker's own voice | XTTS v2 or ElevenLabs |
| Live translation | `POST /api/live-translate/chunk/` takes a few seconds of microphone audio and returns `{original, translated, language_detected}` | faster-whisper, deep-translator |
| Shorts | A long video (an upload or a YouTube link) becomes vertical clips: the transcript goes to an LLM that picks the highlights, then each one is cut and reframed on the faces | faster-whisper, OpenRouter, OpenCV, yt-dlp, ffmpeg |
| Editorial assistant | Drafts, rewrites and headlines | OpenRouter, or Ollama on a free endpoint |
| Stock media | Search photos and videos from the media library | Pexels API |

**Background jobs** (APScheduler, `ENABLE_SCHEDULER`): daily statistics snapshots, a weekly report by e-mail,
anomaly checks for the admin dashboard, and deletion of media older than `MEDIA_RETENTION_DAYS`.

</details>

<a id="roles"></a>

## <img src="docs/assets/icons/users.svg" width="26" align="top"> Roles

Each account has one role. The API enforces it on every route; the admin page **Roles** shows the same table,
served by `GET /api/admin/roles/`.

| Capability | Admin | Editor | Designer |
| --- | :---: | :---: | :---: |
| Manage users | ● | | |
| Create and edit design templates | ● | | ● |
| Approve or reject submitted templates | ● | | |
| Upload and manage media | ● | ● | ● |
| Create and edit projects | ● | ● | ● |
| Run transcription | ● | ● | |
| Run translation | ● | ● | |
| Run video editing and export | ● | ● | |
| Use the editorial assistant | ● | ● | ● |
| See the admin dashboard and statistics | ● | | |

<a id="studios"></a>

## <img src="docs/assets/icons/film.svg" width="26" align="top"> Studios

<img src="docs/assets/studios.svg" alt="The studio opens in an iframe, sends ready, receives the document, works on the user's machine, saves through the media library and links the file to a project or template" width="100%">

The video studio (`/video-editor`) and the photo studio (`/editor`) are
[FilmCraft](https://github.com/storytold/filmcraft) and [PhotoCraft](https://github.com/storytold/photocraft)
(MIT / Apache-2.0), built to WebAssembly and shown only under Absat's names, "Absat Video" and "Absat Photo".

<details>
<summary><b>How they are built and embedded</b></summary>

- **Build:** `./crafts/build.sh` clones the pinned commits next to the repository, applies the patches in
  [`crafts/`](crafts/), builds with `trunk` and copies the result to `frontend/public/crafts/<app>/` (about 50 MB
  each, so the builds are not committed). Needs Rust with `wasm32-unknown-unknown`, `wasm-bindgen-cli 0.2.129`,
  `trunk` and `wasm-opt`.
- **Patches:** Absat's names and logo only (the upstream names and logos are trademarks outside the license),
  the Noir theme, `?theme=` and `?lang=`, a host bridge for the photo studio, and the browser fixes below.
- **Bridge:** `components/studio/CraftStudio.tsx` loads a studio with `?host=parent` and talks to it with
  `postMessage`: the studio says it is ready, Absat sends the file to open, and every save comes back as a
  `.fcproj` or `.pcraft` file that goes through the media and project APIs. The video studio also reports unsaved
  changes, so leaving it asks first.
- **Licenses:** `build.sh` puts `LICENSE-MIT`, `LICENSE-APACHE` and `NOTICE` next to each build, as the license
  asks.

The details are in [`crafts/README.md`](crafts/README.md).

</details>

<a id="design"></a>

## <img src="docs/assets/icons/palette.svg" width="26" align="top"> Design

<img src="docs/assets/noir.svg" alt="The Noir palette: four near-black greens, a pale grey for text and one orange accent; square corners, grey previews until hover, light or dark from the device, Arabic mirrored" width="100%">

- **Square corners everywhere**, by one rule at the end of `globals.css`; only spinners and the background glow stay
  round. Inside the studios, a one-line change in egui's painter does the same (see below).
- **The landing page** uses only Absat's own material: isometric line drawings, real screens of the app and GSAP
  scroll motion (stacked sheets, a tilted wall of screens behind the contact form, a numbered FAQ, a plan-style
  comparison). Motion stops when the system asks for reduced motion.
- **Translations** live in `frontend/lib/i18n.tsx`: about a thousand keys, each in French and Arabic. In Arabic the
  whole layout mirrors, with logical CSS (`ps`, `pe`, `start`, `end`) instead of left and right.

<a id="notes"></a>

## <img src="docs/assets/icons/wrench.svg" width="26" align="top"> Engineering notes

<img src="docs/assets/problems.svg" alt="Four problems solved: the photo studio crashed in the browser on std::time::Instant, a build looped in wasm-opt, crates were compiled twice, and egui drew rounded corners in hundreds of places" width="100%">

<details>
<summary><b>The four problems in text</b></summary>

| Problem | Cause | Fix |
| --- | --- | --- |
| The photo studio crashed when it opened | Every frame it read `std::time::Instant::now()` to time its preferences and autosave, which panics in the browser | On wasm it calls `tick_without_clock`: preferences are still stored, and the timed work waits for a clock |
| One studio build took about an hour | `wasm-opt -Oz --converge` kept re-optimizing a 50 MB module | `-O2` without `--converge`, for a slightly larger file |
| Some crates were compiled twice | Pointing the craft libraries at a patched copy pulled their whole workspace in again | `[patch]` every crate of that workspace, not only the one that changed |
| Rounded corners inside the studios | egui draws a radius in hundreds of places, and the two studios pin different egui commits | Patch epaint once so every rectangle is square, and point both studios at those local copies |

</details>

<a id="run"></a>

## <img src="docs/assets/icons/terminal.svg" width="26" align="top"> Run it

Needs Python 3.11+, Node 20+, MySQL 8 and ffmpeg.

```bash
# API
cd backend
python -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env          # then fill in SECRET_KEY, the DB_* values and any API keys you use
python manage.py migrate
python manage.py createsuperuser
python manage.py seed_templates   # optional: starter templates
python manage.py runserver        # http://localhost:8000
```

```bash
# Web app
cd frontend
npm install
cp .env.local.example .env.local  # NEXT_PUBLIC_API_URL=http://localhost:8000
npm run dev                       # http://localhost:3000
```

```bash
# Studios (optional; without them the two studio pages stay empty)
./crafts/build.sh
```

<details>
<summary><b>Environment variables</b></summary>

| Variable | Used for |
| --- | --- |
| `SECRET_KEY`, `DEBUG`, `ALLOWED_HOSTS` | Django |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT` | MySQL |
| `EMAIL_*`, `DEFAULT_FROM_EMAIL`, `FRONTEND_URL` | Password reset and the weekly report |
| `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` | Editorial assistant and shorts |
| `OLLAMA_FREE_API_*` | The assistant on a free Ollama endpoint instead |
| `PEXELS_API_KEY` | Stock photos and videos |
| `EDITOR_MEDIA_BASE_URL` | Where the studios fetch media from |
| `ENABLE_SCHEDULER`, `MEDIA_RETENTION_DAYS` | Background jobs |
| `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_CONTACT_EMAIL` | Web app: the API, and where the contact form writes to |

</details>

<a id="repo"></a>

## <img src="docs/assets/icons/folder.svg" width="26" align="top"> Repository

<table>
  <tr>
    <td width="60" align="center"><img src="docs/assets/icons/layers.svg" width="30"></td>
    <td><a href="frontend/"><b>frontend/</b></a><br>The Next.js 15 app: the landing page (<code>components/marketing/</code>), the signed-in pages under <code>app/</code>, the studio bridge, and the translations in <code>lib/i18n.tsx</code>.</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/assets/icons/grid.svg" width="30"></td>
    <td><a href="backend/"><b>backend/</b></a><br>The Django REST API: settings in <code>config/</code>, the 14 apps in <code>apps/</code>, and the seed and clean-up commands under each app's <code>management/commands/</code>.</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/assets/icons/film.svg" width="30"></td>
    <td><a href="crafts/"><b>crafts/</b></a><br>The studios: pinned upstream commits, the Absat patches, the egui square-corner patch, the brand images and <code>build.sh</code>.</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/assets/icons/camera.svg" width="30"></td>
    <td><a href="media/"><b>media/</b></a><br>The scripts that record the tour and draw this page's images, and the videos.</td>
  </tr>
</table>

<a id="recording"></a>

## <img src="docs/assets/icons/camera.svg" width="26" align="top"> Recording the videos

The tour is recorded with Playwright in Chromium at 1440 × 900, against a local copy of the app with test data.
A script scrolls the landing page, signs in, and opens the workspace, both studios and transcription;
[`cut.sh`](media/cut.sh) then cuts the clips and the GIFs with ffmpeg.

```bash
cd media
npm install && npx playwright install chromium
ABSAT_EMAIL=<a test account> ABSAT_PASSWORD_FILE=<file with a PASSWORD= line> node rec-tour.mjs http://localhost:3000
./cut.sh vid/<recording>.webm
```

The images on this page are drawn by [`make-visuals.py`](media/make-visuals.py) and checked with
`node render.mjs ../docs/assets/<file>.svg`.

## <img src="docs/assets/icons/lock.svg" width="26" align="top"> Secrets

> [!IMPORTANT]
> No password, token or key is stored in this repository. They go in `backend/.env` and `frontend/.env.local`,
> which git ignores; the `.example` files only show the names. The recording script reads the test password from a
> file you point it to and never prints it.
