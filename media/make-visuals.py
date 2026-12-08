"""Draws the README's images as monochrome SVG in docs/assets/, with Absat's orange as the only accent.
Transparent background, thin borders; each image follows the reader's light or dark theme.
Run: python3 media/make-visuals.py   then check with: node media/render.mjs docs/assets/<name>.svg [dark]
"""
from pathlib import Path
from html import escape

OUT = Path(__file__).resolve().parent.parent / "docs" / "assets"
FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans', Helvetica, Arial, sans-serif"
MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"

# GitHub's own greys, light then dark; .ac is Absat's orange (darker on light pages for contrast).
STYLE = """<style>
.fg{fill:#1f2328}.mu{fill:#59636e}.card{fill:#f6f8fa;stroke:#d1d9e0}.em{fill:#f6f8fa;stroke:#d9480f}
.ln{stroke:#d1d9e0}.ar{stroke:#818b98}.arf{fill:#818b98}.ic{stroke:#59636e}.chip{fill:none;stroke:#d1d9e0}
.ac{fill:#d9480f}.acs{stroke:#d9480f}.acc{fill:none;stroke:#d9480f}
@media (prefers-color-scheme: dark){
.fg{fill:#f0f6fc}.mu{fill:#9198a1}.card{fill:#151b23;stroke:#3d444d}.em{fill:#151b23;stroke:#ff6b2c}
.ln{stroke:#3d444d}.ar{stroke:#656c76}.arf{fill:#656c76}.ic{stroke:#9198a1}.chip{fill:none;stroke:#3d444d}
.ac{fill:#ff6b2c}.acs{stroke:#ff6b2c}.acc{fill:none;stroke:#ff6b2c}}
</style>"""

ICONS = {  # 24x24 line icons, square corners to match the app
    "play": '<rect x="2.5" y="4" width="19" height="16"/><path d="M10 9v6l5-3z"/>',
    "grid": '<rect x="3" y="3" width="7.5" height="7.5"/><rect x="13.5" y="3" width="7.5" height="7.5"/><rect x="3" y="13.5" width="7.5" height="7.5"/><rect x="13.5" y="13.5" width="7.5" height="7.5"/>',
    "network": '<rect x="9" y="2.5" width="6" height="5"/><rect x="2.5" y="16.5" width="6" height="5"/><rect x="15.5" y="16.5" width="6" height="5"/><path d="M12 7.5v4.5M5.5 16.5V12h13v4.5"/>',
    "film": '<rect x="3" y="4" width="18" height="16"/><path d="M7 4v16M17 4v16M3 8h4M3 12h4M3 16h4M17 8h4M17 12h4M17 16h4"/>',
    "users": '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.2c2.1.7 3.5 2.8 3.5 5.8"/>',
    "palette": '<rect x="3" y="3" width="18" height="18"/><path d="M3 12h18M12 3v18"/><rect x="5.5" y="5.5" width="4" height="4" class="acs"/>',
    "wrench": '<path d="M14.7 6.3a4 4 0 0 0 5 5l-9.4 9.4a2.1 2.1 0 0 1-3-3z"/><path d="M14.7 6.3 17.5 3.5a4 4 0 0 1 3 3l-2.8 2.8"/>',
    "folder": '<path d="M3 5h6l2 2.5h10V20H3z"/>',
    "camera": '<rect x="2.5" y="6.5" width="13" height="11"/><path d="M15.5 10.5 21.5 7v10l-6-3.5"/>',
    "lock": '<rect x="4.5" y="10.5" width="15" height="10"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/>',
    "terminal": '<rect x="2.5" y="4" width="19" height="16"/><path d="m7 9.5 3 2.5-3 2.5M12.5 15h4.5"/>',
    "brain": '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
    "globe": '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>',
    "layers": '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
    "shield": '<path d="M12 3 4.5 6v6c0 4.5 3.2 7.8 7.5 9 4.3-1.2 7.5-4.5 7.5-9V6z"/><path d="m9 12 2 2 4-4"/>',
    "route": '<circle cx="5" cy="6" r="2.5"/><circle cx="19" cy="18" r="2.5"/><path d="M7.5 6H15a3.5 3.5 0 0 1 0 7H9a3.5 3.5 0 0 0 0 7h7.5"/>',
    "cube": '<path d="M12 2.5 20.5 7v10L12 21.5 3.5 17V7z"/><path d="m3.5 7 8.5 4.5L20.5 7M12 11.5v10"/>',
    "mic": '<rect x="9" y="3" width="6" height="11"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
    "book": '<path d="M4 3h16v15H5.5A1.5 1.5 0 0 0 4 19.5z"/><path d="M4 19.5A1.5 1.5 0 0 0 5.5 21H20v-3"/><path d="M8 7.5h8M8 11h6"/>',
}


def icon(name, x, y, size=24):
    s = size / 24
    return (f'<g class="ic" transform="translate({x},{y}) scale({s:.3f})" fill="none" stroke-width="1.7" '
            f'stroke-linecap="square" stroke-linejoin="miter">{ICONS[name]}</g>')


def t(x, y, text, size=15, cls="mu", weight=400, anchor="start", mono=False, spacing=None):
    extra = f' font-family="{MONO}"' if mono else ""
    extra += f' letter-spacing="{spacing}"' if spacing else ""
    return f'<text class="{cls}" x="{x}" y="{y}" font-size="{size}" font-weight="{weight}" text-anchor="{anchor}"{extra}>{escape(text)}</text>'


def svg(w, h):
    return [f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" font-family="{FONT}">', STYLE,
            '<defs><marker id="a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">'
            '<path class="arf" d="M0 0 L10 5 L0 10 z"/></marker></defs>']


def header(p, kicker, title, sub=None, x=0):
    p.append(f'<rect class="ac" x="{x}" y="9" width="10" height="10"/>')
    p.append(t(x + 18, 19, kicker.upper(), 12, "mu", 600, spacing=2))
    p.append(t(x, 52, title, 24, "fg", 600))
    if sub:
        p.append(t(x, 80, sub, 15))


def box(x, y, w, h, cls="card"):
    return f'<rect class="{cls}" x="{x}" y="{y}" width="{w}" height="{h}" stroke-width="1"/>'


def stat(x, y, w, h, big, label, ic=None, big_size=32):
    out = [box(x, y, w, h)]
    if ic:
        out.append(icon(ic, x + 20, y + 22))
    out.append(t(x + 20, y + (82 if ic else 56), big, big_size, "fg", 600))
    out.append(t(x + 20, y + h - 20, label, 14))
    return out


def node(x, y, w, h, title, lines=(), cls="card", title_size=15, line_size=13):
    out = [box(x, y, w, h, cls)]
    out.append(t(x + 16, y + 27, title, title_size, "fg", 600))
    for i, ln in enumerate(lines):
        out.append(t(x + 16, y + 50 + i * 18, ln, line_size))
    return out


def arrow(x1, y1, x2, y2, dash=None, curve=False):
    d = f'M{x1} {y1} C{(x1+x2)/2} {y1}, {(x1+x2)/2} {y2}, {x2} {y2}' if curve else f'M{x1} {y1} L{x2} {y2}'
    ds = f' stroke-dasharray="{dash}"' if dash else ""
    return f'<path class="ar" d="{d}" fill="none" stroke-width="1.5"{ds} marker-end="url(#a)"/>'


def chip(x, y, text, size=12, mono=False):
    w = len(text) * size * (0.62 if mono else 0.56) + 20
    return [f'<rect class="chip" x="{x}" y="{y}" width="{w:.0f}" height="{size+12}" stroke-width="1"/>',
            t(x + 10, y + size + 2, text, size, "mu", 500, mono=mono)], w


def save(name, parts):
    (OUT / f"{name}.svg").write_text("\n".join(parts) + "\n</svg>\n", encoding="utf-8")
    print("wrote", name)


# ---------- isometric boxes, the landing page's drawing style ----------
C, S = 0.8660254, 0.5


def iso(x, y, z, u):
    return (x - y) * C * u, (x + y) * S * u - z * u


def iso_box(ox, oy, x, y, z, w, d, h, u, hot=False, inner=""):
    def P(px, py, pz):
        a, b = iso(px, py, pz, u)
        return f"{ox + a:.1f},{oy + b:.1f}"
    top = [P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)]
    left = [P(x, y + d, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x, y + d, z + h)]
    right = [P(x + w, y, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x + w, y, z + h)]
    st = 'class="acs"' if hot else 'class="ar"'
    dash = '' if hot else ' stroke-dasharray="1.5 2.5"'
    fill = 'fill="none"'
    return (f'<g>{inner}<polygon points="{" ".join(left)}" {fill} {st} stroke-width="1"{dash}/>'
            f'<polygon points="{" ".join(right)}" {fill} {st} stroke-width="1"/>'
            f'<polygon points="{" ".join(top)}" {fill} {st} stroke-width="1"/></g>')


# ---------- icons for the headings ----------
(OUT / "icons").mkdir(exist_ok=True)
for name in ICONS:
    (OUT / "icons" / f"{name}.svg").write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">{STYLE}{icon(name, 0, 0)}</svg>\n')

# ---------- banner: three sheets stacking on a drifting grid ----------
W, H, G = 1200, 260, 26
p = svg(W, H)
p.insert(2, """<style>.gl{stroke:#d0d7de}@media (prefers-color-scheme: dark){.gl{stroke:#2a313a}}</style>""")
p.append(f"""<defs>
<pattern id="grid" width="{G}" height="{G}" patternUnits="userSpaceOnUse">
<path class="gl" d="M{G} 0 H0 V{G}" fill="none" stroke-width="1"/>
<animateTransform attributeName="patternTransform" type="translate" from="0 0" to="{G} {G}" dur="9s" repeatCount="indefinite"/>
</pattern>
<radialGradient id="fade" cx="0.15" cy="0.5" r="0.9"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#fff" stop-opacity=".7"/><stop offset="1" stop-color="#fff" stop-opacity=".25"/></radialGradient>
<mask id="m"><rect width="{W}" height="{H}" fill="url(#fade)"/></mask>
<clipPath id="c"><rect width="{W}" height="{H}"/></clipPath>
</defs>
{box(.5, .5, W - 1, H - 1)}
<g clip-path="url(#c)"><g mask="url(#m)"><rect width="{W}" height="{H}" fill="url(#grid)"/></g></g>""")
# the templates drawing from the landing page: three sheets, the top one in the accent, gently bobbing
ox, oy, u = 168, 150, 15
p.append(iso_box(ox, oy, 0, 0, 0, 7, 5, .4, u))
p.append(iso_box(ox, oy, .9, -.9, 1.6, 7, 5, .4, u))
p.append(iso_box(ox, oy, 1.8, -1.8, 3.2, 7, 5, .4, u, True,
                 '<animateTransform attributeName="transform" type="translate" values="0 0;0 -9;0 0" dur="3.2s" '
                 'repeatCount="indefinite" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1"/>'))
TX = 340
p.append(f'<rect class="ac" x="{TX}" y="60" width="10" height="10"><animate attributeName="opacity" values="1;.25;1" dur="2.4s" repeatCount="indefinite"/></rect>')
p.append(t(TX + 18, 70, "MEDIA PRODUCTION PLATFORM · FR / AR", 13, "mu", 600, spacing=3))
p.append(t(TX - 3, 143, "Absat", 76, "fg", 700, spacing=-1))
p.append(t(TX, 181, "Templates, video and photo studios, transcription, dubbing and AI, in one newsroom tool.", 19))
p.append(t(TX, 219, "Next.js 15  ·  Django REST  ·  MySQL  ·  Rust → WebAssembly  ·  GSAP  ·  faster-whisper", 14, "mu", 500))
save("banner", p)

# ---------- at a glance ----------
p = svg(1200, 380)
header(p, "At a glance", "A newsroom's production chain, from the idea to the export")
hl = [("grid", "14", "Django apps behind the API"), ("route", "88", "URL routes, JWT-protected API"),
      ("users", "3", "roles: admin, designer, editor"), ("layers", "16", "pages in the Next.js app"),
      ("globe", "FR · AR", "every screen, Arabic right to left"), ("film", "2", "studios compiled to WebAssembly"),
      ("mic", "6", "speech and AI tools"), ("palette", "1", "accent colour, square corners")]
for i, (ic, big, lab) in enumerate(hl):
    p += stat((i % 4) * 302, 84 + (i // 4) * 148, 290, 134, big, lab, ic, 30)
save("glance", p)

# ---------- architecture ----------
p = svg(1200, 620)
header(p, "Architecture", "One web app, one API, the heavy work on the server",
       "The browser never talks to an AI provider: every model call goes through Django, behind the user's role.")
p += node(0, 110, 230, 150, "Browser", ["Next.js 15 · App Router", "FR / AR, right to left", "light and dark themes", "JWT in every request"])
p += node(0, 290, 230, 130, "Studios (iframe)", ["Absat Video · Absat Photo", "Rust + egui → WebAssembly", "postMessage bridge"], "em")
p += node(0, 450, 230, 120, "Landing page", ["GSAP motion,", "real screens of the app"])
p.append(f'<rect class="ln" x="270" y="104" width="930" height="510" fill="none" stroke-width="1" stroke-dasharray="4 4"/>')
p.append(t(292, 132, "DJANGO 5 · REST FRAMEWORK · SIMPLE JWT", 12, "mu", 600, spacing=2))
apps = [("users", "accounts, roles, e-mail"), ("projects", "work in progress"), ("design_templates", "library + review"),
        ("activity", "audit, jobs, admin stats"), ("transcription", "speech to text"), ("translation", "text to Arabic"),
        ("dubbing", "voice in another language"), ("voice_cloning", "XTTS v2 · ElevenLabs"), ("live_translate", "microphone, chunk by chunk"),
        ("shorts", "long video → 9:16 clips"), ("editorial", "AI writing assistant"), ("video", "uploads and exports"),
        ("editor_api", "files for the studios"), ("media_assets", "uploads, Pexels")]
for i, (a, d) in enumerate(apps):
    x, y = 292 + (i % 2) * 226, 150 + (i // 2) * 62
    p.append(box(x, y, 214, 52, "em" if a in ("transcription", "dubbing", "shorts", "editorial", "editor_api") else "card"))
    p.append(t(x + 14, y + 22, a, 13.5, "fg", 600, mono=True))
    p.append(t(x + 14, y + 41, d, 12.5))
p += node(770, 150, 410, 150, "Speech and AI engines", ["faster-whisper: transcription, live chunks", "deep-translator: text to Arabic, French, English",
                                                      "edge-tts / XTTS v2 / ElevenLabs: voices", "OpenCV + yt-dlp: face-aware vertical crops",
                                                      "OpenRouter or Ollama: the editorial LLM"])
p += node(770, 320, 200, 120, "MySQL 8", ["users, projects,", "templates, jobs,", "audit trail"])
p += node(980, 320, 200, 120, "Media storage", ["uploads, exports,", ".fcproj / .pcraft", "studio documents"])
p += node(770, 460, 410, 110, "APScheduler", ["daily snapshots, weekly report,", "anomaly checks, media retention"])
p.append(arrow(230, 185, 288, 185))
p.append(arrow(230, 355, 288, 548, curve=True))
p.append(t(240, 470, "saves", 11, "mu", 500))
p.append(arrow(752, 240, 766, 225))
p.append(arrow(752, 380, 766, 380))
save("architecture", p)

# ---------- studios ----------
p = svg(1200, 430)
header(p, "Studios", "Two desktop-class editors, running in the browser",
       "FilmCraft and PhotoCraft (MIT / Apache-2.0), patched to Absat's names, theme and corners, and compiled to WebAssembly.")
steps = [("1 · Open", ["/video-editor or /editor", "loads the wasm build in an", "iframe: ?host=parent&theme"]),
         ("2 · Ready", ["The studio posts", "<app>:ready; Absat sends", "the project's document"]),
         ("3 · Work", ["Timeline, layers, effects,", "export, all on the user's", "machine, no server render"]),
         ("4 · Save", ["<app>:save hands back the", ".fcproj / .pcraft file;", "it goes to the media library"]),
         ("5 · Link", ["Stored in project_data.craft", "or template_data.craft;", "a project is made if none"])]
for i, (ti, ls) in enumerate(steps):
    x = i * 244
    p += node(x, 104, 224, 120, ti, ls, "em" if i == 3 else "card")
    if i < 4:
        p.append(arrow(x + 226, 164, x + 240, 164))
cards = [("crafts/build.sh", ["checks out the pinned commits,", "applies the patches, builds with", "cargo xtask web and trunk"]),
         ("*-absat.patch", ["Absat names and logo only, Noir", "theme, English UI, host bridge,", "no clock calls on wasm"]),
         ("egui-absat.patch", ["one change in epaint:", "every rectangle is drawn square,", "in every panel and menu"]),
         ("licenses/", ["MIT and Apache texts and the", "NOTICE ship next to each build,", "as the licenses require"])]
for i, (ti, ls) in enumerate(cards):
    x = i * 304
    p += node(x, 256, 288, 112, ti, ls)
cx = 0
for c in ["≈ 50 MB wasm per studio, ≈ 19 MB gzipped", "builds are gitignored: frontend/public/crafts/", "UI in English only, by choice"]:
    parts, w = chip(cx, 392, c)
    p += parts
    cx += w + 10
save("studios", p)

# ---------- the Noir design system ----------
p = svg(1200, 330)
header(p, "Design", "Noir: one theme, one accent, no rounded corners")
sw = [("#090D0C", "bg-0"), ("#0E1513", "bg-1"), ("#121A17", "bg-2"), ("#18211E", "bg-3"), ("#C9D4D0", "text"), ("#FF6B2C", "accent")]
for i, (hexv, name) in enumerate(sw):
    x = i * 150
    p.append(f'<rect x="{x}" y="88" width="136" height="96" fill="{hexv}" stroke="#3d444d" stroke-width="1"/>')
    p.append(t(x, 206, name, 13, "fg", 600))
    p.append(t(x, 224, hexv, 12, "mu", 500, mono=True))
rules = [("Square", "one CSS rule zeroes every radius"), ("Grey until hover", "template previews"),
         ("Follows the device", "light or dark by default"), ("RTL mirrored", "Arabic flips every layout")]
for i, (a, b) in enumerate(rules):
    x, y = 920 + 0, 88 + i * 50
    p.append(box(x, y, 280, 42))
    p.append(t(x + 14, y + 18, a, 13, "fg", 600))
    p.append(t(x + 14, y + 34, b, 12))
p.append(t(0, 280, "The landing page is drawn with the same tokens: isometric line drawings, GSAP scroll motion,", 14))
p.append(t(0, 302, "and only real screens of the app, so nothing on it belongs to another brand.", 14))
save("noir", p)

# ---------- problems solved ----------
p = svg(1200, 440)
header(p, "Engineering notes", "Problems found and solved on the way")
probs = [("The photo studio crashed on start", ["std::time::Instant::now panics on wasm;", "upstream called it every frame."], "tick_without_clock on wasm"),
         ("One studio build took an hour", ["wasm-opt -Oz --converge kept looping", "over a 50 MB module."], "wasm-opt -O2"),
         ("Two copies of the same crates", ["Patching craft-libs pulled in its", "workspace crates a second time."], "[patch] the workspace crates too"),
         ("Rounded corners inside the studios", ["egui draws radii in hundreds of places,", "in two forks pinned at different commits."], "epaint: radius → 0")]
for i, (title, lines, fix) in enumerate(probs):
    x, y = (i % 2) * 608, 84 + (i // 2) * 178
    p.append(box(x, y, 592, 162))
    p.append(t(x + 20, y + 34, title, 17, "fg", 600))
    for j, ln in enumerate(lines):
        p.append(t(x + 20, y + 64 + j * 20, ln, 14))
    p.append(t(x + 20, y + 136, "FIX", 11, "mu", 700, spacing=2))
    p += chip(x + 54, y + 120, fix, 12, mono=True)[0]
save("problems", p)
