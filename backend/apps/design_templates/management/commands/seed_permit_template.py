"""
Seed the "تصريح" (permit / statement) template converted 1:1 from the source
PSD file ``قالب التصريح.psd``.

The PSD is reproduced at its NATIVE resolution (3226 × 3500) — no scaling — and
each PSD layer becomes a platform element according to its layer name / kind:

    image                       -> editable photo           (Konva image)
    blending mode : multiply    -> colour overlay            (rect, multiply blend, locked)
    fixed elements / element    -> branding, NOT editable     (locked image, as-is)
    title's Rectangle / Rect 1/2-> editable shape             (Konva rect)
    main title / text 1/2 / date-> editable text              (Konva text)

Per-layer publish permissions (``editable_layers``) are left empty so the admin
can configure them later at publish time.

The rasterised assets live in ``frontend/public/templates/permit/`` and are
served from the Next.js origin (e.g. ``/templates/permit/permit_photo.png``).
"""
from pathlib import Path

from django.core.files import File
from django.core.management.base import BaseCommand

from apps.design_templates.models import DesignTemplate
from apps.users.models import User

# Native PSD canvas — kept as-is per request ("لا تغير أي أحجام").
CANVAS_W = 3226
CANVAS_H = 3500

ASSET_BASE = "/templates/permit"

# Thumbnail rendered from the flattened PSD composite (scratchpad).
THUMB_PATH = (
    "/private/tmp/claude-501/-Users-meldesign-Development-media-production-platform-copy/"
    "34c371dd-143b-4497-9082-5ede81e8656f/scratchpad/permit/permit_thumb.jpg"
)


# ── Element helpers ─────────────────────────────────────────────────────────
def image_el(_id, name, x, y, w, h, src, locked):
    return {
        "id": _id, "type": "image", "name": name,
        "x": x, "y": y, "width": w, "height": h,
        "src": src, "opacity": 1,
        "locked": locked, "visible": True, "draggable": not locked,
    }


def rect_el(_id, name, x, y, w, h, fill, *, opacity=1, locked=False, gco=None):
    el = {
        "id": _id, "type": "rect", "name": name,
        "x": x, "y": y, "width": w, "height": h,
        "fill": fill, "stroke": "transparent", "strokeWidth": 0,
        "cornerRadius": 0, "opacity": opacity,
        "locked": locked, "visible": True, "draggable": not locked,
    }
    if gco:
        el["globalCompositeOperation"] = gco
    return el


def text_el(_id, name, x, y, w, text, font_size, fill, *, font_style="bold"):
    return {
        "id": _id, "type": "text", "name": name,
        "x": x, "y": y, "width": w,
        "text": text,
        "fontSize": font_size, "fill": fill,
        "fontFamily": "Alakhbar", "fontStyle": font_style,
        "align": "right", "lineHeight": 1, "opacity": 1,
        "locked": False, "visible": True, "draggable": True,
    }


# ── Template definition (array order = back → front) ─────────────────────────
def build_elements():
    return [
        # [0] image  — the news photo (editable / replaceable)
        image_el("photo", "الصورة", 0, 0, CANVAS_W, CANVAS_H,
                 f"{ASSET_BASE}/permit_photo.png", locked=False),

        # [1] blending mode : multiply — navy colour overlay over the photo
        rect_el("overlay", "تراكب اللون (Multiply)", 0, 0, CANVAS_W, CANVAS_H,
                "#002467", opacity=1, locked=True, gco="multiply"),

        # [2] fixed elements — channel logo + social bar (locked, as-is)
        image_el("fixed-elements", "العناصر الثابتة (شعار + تواصل)",
                 -364, 219, 3376, 5777,
                 f"{ASSET_BASE}/permit_fixed_elements.png", locked=True),

        # [3] date — editable text
        text_el("date", "التاريخ", 276, 3206, 357, "13-08-2024", 78, "#003EBC"),

        # [4] fixed element — small corner accent (locked, as-is)
        image_el("fixed-element", "عنصر ثابت", 2986, 1755, 94, 93,
                 f"{ASSET_BASE}/permit_fixed_element.png", locked=True),

        # [5] title's Rectangle — editable shape (blue, 85%)
        rect_el("title-rect", "مستطيل العنوان", 1612, 1807, 1414, 194,
                "#0E29A7", opacity=0.85),

        # [6] main title — editable text (white on blue bar)
        text_el("main-title", "العنوان الرئيسي", 1671, 1850, 1257,
                "وزيرا النقل والتعليم العالي", 134, "#FFFFFF"),

        # [7] Rectangle 2 — editable shape (white bar)
        rect_el("rect-2", "مستطيل 2", 1326, 2214, 1696, 178, "#FFFFFF"),

        # [8] text 2 — editable text (blue on white bar)
        text_el("text-2", "النص 2", 1430, 2231, 1544,
                "بين الأحياء الجامعية والكليات", 130, "#2C44B3"),

        # [9] Rectangle 1 — editable shape (white bar)
        rect_el("rect-1", "مستطيل 1", 1326, 2019, 1697, 178, "#FFFFFF"),

        # [10] text 1 — editable text (blue on white bar)
        text_el("text-1", "النص 1", 1402, 2048, 1572,
                "يبحثان خطة النقل", 130, "#2C44B3"),
    ]


TEMPLATE = {
    "title": "تصريح",
    "description": (
        "قالب تصريح إخباري محوّل من ملف PSD الأصلي بدقته الكاملة (3226×3500). "
        "العناصر القابلة للتعديل: الصورة، المستطيلات، والنصوص (العنوان والتاريخ). "
        "الشعار وشريط التواصل عناصر ثابتة. الصلاحيات تُضبط من قبل الأدمن لاحقاً."
    ),
    "template_type": "news_image",
    "status": "pending_review",   # admin reviews, sets permissions, then publishes
    "tags": "تصريح,خبر,statement,news,الأخبار,social",
}


class Command(BaseCommand):
    help = "Seed the تصريح (permit) template converted 1:1 from the source PSD."

    def add_arguments(self, parser):
        parser.add_argument("--update", action="store_true",
                            help="Overwrite template_data/thumbnail if it already exists.")

    def handle(self, *args, **options):
        admin = User.objects.filter(role="admin").first()

        template_data = {
            "elements": build_elements(),
            "bgColor": "#002467",
            "canvas": {"width": CANVAS_W, "height": CANVAS_H},
        }

        obj, created = DesignTemplate.objects.get_or_create(
            title=TEMPLATE["title"],
            defaults={
                "description":   TEMPLATE["description"],
                "template_type": TEMPLATE["template_type"],
                "status":        TEMPLATE["status"],
                "tags":          TEMPLATE["tags"],
                "template_data": template_data,
                "editable_layers": {},          # left for the admin to configure
                "created_by":    admin,
            },
        )

        if not created and options["update"]:
            obj.description    = TEMPLATE["description"]
            obj.template_type  = TEMPLATE["template_type"]
            obj.template_data  = template_data
            obj.tags           = TEMPLATE["tags"]
            obj.save(update_fields=[
                "description", "template_type", "template_data", "tags", "updated_at",
            ])
            self.stdout.write(self.style.WARNING(f"↺  Updated — {obj.title} (id={obj.id})"))
        elif not created:
            self.stdout.write(f"–  Skipped — {obj.title} already exists (use --update).")
        else:
            self.stdout.write(self.style.SUCCESS(f"✓  Created — {obj.title} (id={obj.id})"))

        # Attach thumbnail (best-effort)
        thumb = Path(THUMB_PATH)
        if thumb.exists() and (created or options["update"]):
            with thumb.open("rb") as fh:
                obj.thumbnail.save("permit_thumb.jpg", File(fh), save=True)
            self.stdout.write(f"   thumbnail set ({obj.thumbnail.url})")

        self.stdout.write(self.style.SUCCESS(
            f"\nDone. status='{obj.status}', editable_layers left empty for admin. "
            f"{len(template_data['elements'])} elements at {CANVAS_W}×{CANVAS_H}."
        ))
