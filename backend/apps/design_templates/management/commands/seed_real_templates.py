from django.core.management.base import BaseCommand
from apps.design_templates.models import DesignTemplate
from apps.users.models import User


# ---------------------------------------------------------------------------
# Layer helpers
# ---------------------------------------------------------------------------

def img(x, y, w, h, src, name, locked=True, visible=True):
    return {
        "className": "Image",
        "attrs": {
            "x": x, "y": y, "width": w, "height": h,
            "src": src, "name": name,
            "locked": locked, "visible": visible,
        },
    }


def txt(x, y, content, font_size, fill, name, locked=False, visible=True, **kw):
    return {
        "className": "Text",
        "attrs": {
            "x": x, "y": y, "text": content,
            "fontSize": font_size, "fill": fill,
            "fontFamily": "Alakhbar-Regular", "name": name,
            "locked": locked, "visible": visible,
            **kw,
        },
    }


def stage(width, height, children, restricted=True):
    data = {
        "attrs": {"width": width, "height": height},
        "className": "Stage",
        "children": [{"attrs": {}, "className": "Layer", "children": children}],
    }
    if restricted:
        data["restricted"] = True
    return data


# ---------------------------------------------------------------------------
# Template definitions
#
# Each design is broken into its original PSD groups as individual layers:
#
#   tesri7  (تصريح)            3000×3000 PSD → 1200×1200 canvas  scale=0.40
#   tesri7-alakhbar             3226×3500 PSD → 1200×1302 canvas  scale=0.372
#   3ajil   (عاجل)              2000×2000 PSD → 1200×1200 canvas  scale=0.60
#
# Layer order (bottom → top in Konva array, which = back → front on canvas):
#   [0]   user photo     (unlocked — editor uploads here)
#   [1]   background     (locked — main gradient / colour fill)
#   [2-n] design accents (locked — logo, quote marks, social bar …)
#   [n+1] text layers    (unlocked — editable content)
# ---------------------------------------------------------------------------

REAL_TEMPLATES = [

    # ── تصريح ────────────────────────────────────────────────────────────────
    # PSD groups reproduced:
    #   التصميم → bg.png (background with logo/social/quotes erased out)
    #   1 "     → q1.png  (first quotation-mark pair)
    #   2 "     → q2.png  (second quotation-mark pair)
    #   logo    → logo.png
    #   social  → social.png
    # Text groups: النص · المتحدث · التاريخ
    {
        "title": "تصريح",
        "description":
            "قالب تصريح متحدث - Speaker statement card. "
            "Upload the speaker's photo and fill in statement, name, title, and date.",
        "template_type": "social_post",
        "status": "published",
        "tags": "تصريح,statement,speaker,social",
        "template_data": stage(1200, 1200, [

            # ── user photo (bottom, unlocked) ─────────────────────────────────
            img(0, 0, 1200, 1200, "", "صورة الشخصية", locked=False),

            # ── design layers (locked) ────────────────────────────────────────
            # Background gradient + design colours (التصميم group, logo/social/quotes removed)
            img(0, 0, 1200, 1200, "/templates/tesri7_bg.png",
                "خلفية التصميم"),

            # Quotation-mark pair 1  (PSD group "1 "")
            img(248, 876, 134, 116, "/templates/tesri7_q1.png",
                'علامة الاقتباس "١"'),

            # Quotation-mark pair 2  (PSD group "2 "")
            img(810, 666, 134, 116, "/templates/tesri7_q2.png",
                'علامة الاقتباس "٢"'),

            # Channel logo  (logo white copy)
            img(33, 28, 202, 116, "/templates/tesri7_logo.png",
                "الشعار"),

            # Social-media bar + partner logos  (Group 6)
            img(975, 1065, 170, 110, "/templates/tesri7_social.png",
                "شريط التواصل الاجتماعي"),

            # ── editable text layers ──────────────────────────────────────────
            # النص group  (x=259 y=738 w=682 h=186)
            txt(259, 738, "نص التصريح يكتب هنا", 38, "#ffffff", "نص التصريح",
                width=682, align="right", fontStyle="bold"),

            # المتحدث group — speaker name  (x=517 y=968)
            txt(517, 968, "اسم المتحدث", 26, "#ffffff", "اسم المتحدث"),

            # المتحدث group — speaker title  (x=520 y=1000)
            txt(520, 1000, "منصب المتحدث", 20, "#cccccc", "المنصب"),

            # التاريخ group  (x=74 y=1118)
            txt(74, 1118, "التاريخ", 18, "#cccccc", "التاريخ"),
        ]),
    },

    # ── تصريح الأخبار ────────────────────────────────────────────────────────
    # PSD layers reproduced:
    #   Background PixelLayer + SolidColorFills → bg.png
    #   logo white copy                         → logo.png
    #   Group 6 (social + partner logos)        → social.png
    # Text: person title · statement body · date
    {
        "title": "تصريح الأخبار",
        "description":
            "قالب تصريح إخباري - News statement card for officials and spokespeople. "
            "Upload the person's photo and edit statement, title, and date.",
        "template_type": "social_post",
        "status": "published",
        "tags": "تصريح,خبر,statement,official,social",
        "template_data": stage(1200, 1302, [

            # ── user photo ────────────────────────────────────────────────────
            img(0, 0, 1200, 1302, "", "صورة الشخصية", locked=False),

            # ── design layers ─────────────────────────────────────────────────
            # Background (PixelLayer + colour fills, logo/social erased out)
            img(0, 0, 1200, 1302, "/templates/tesri7-alakhbar_bg.png",
                "خلفية التصميم"),

            # Channel logo  (logo white copy)
            img(50, 73, 181, 98, "/templates/tesri7-alakhbar_logo.png",
                "الشعار"),

            # Social-media bar + partner logos  (Group 6)
            img(951, 1144, 175, 109, "/templates/tesri7-alakhbar_social.png",
                "شريط التواصل الاجتماعي"),

            # ── editable text layers ──────────────────────────────────────────
            # Person title  (x=621 y=689 w=468)
            txt(621, 689, "منصب الشخص", 26, "#ffffff", "المنصب",
                width=468, align="right"),

            # Statement body  (x=521 y=761 w=585)
            txt(521, 761, "نص التصريح يكتب هنا", 32, "#ffffff", "نص التصريح",
                width=585, align="right", fontStyle="bold"),

            # Date  (x=103 y=1198)
            txt(103, 1198, "التاريخ", 20, "#cccccc", "التاريخ"),
        ]),
    },

    # ── عاجل ─────────────────────────────────────────────────────────────────
    # PSD groups reproduced:
    #   التصميم → bg.png (logo/social/badge-deco removed)
    #   logo white copy 2           → logo.png
    #   Group 6 (social icons)      → social.png
    #   Rectangle 12 copy 2 (red ■) → badge_deco.png
    # Text groups: عاجل badge · النص الرئيسي · جهة الخبر · التاريخ
    {
        "title": "عاجل",
        "description":
            "قالب خبر عاجل - Breaking news social-media card. "
            "Upload the news photo and edit the headline, source, and date.",
        "template_type": "social_post",
        "status": "published",
        "tags": "عاجل,خبر عاجل,breaking news,social",
        "template_data": stage(1200, 1200, [

            # ── user photo ────────────────────────────────────────────────────
            img(0, 0, 1200, 1200, "", "الصورة", locked=False),

            # ── design layers ─────────────────────────────────────────────────
            # Background colours + decorative shapes (التصميم, logo/social erased)
            img(0, 0, 1200, 1200, "/templates/3ajil_bg.png",
                "خلفية التصميم"),

            # Channel logo  (logo white copy 2, top-center)
            img(498, 159, 205, 110, "/templates/3ajil_logo.png",
                "الشعار"),

            # Social-media bar + partner logos  (Group 6, bottom-center)
            img(528, 1024, 143, 90, "/templates/3ajil_social.png",
                "شريط التواصل الاجتماعي"),

            # Red square decoration on badge  (Rectangle 12 copy 2)
            img(992, 444, 39, 28, "/templates/3ajil_badge_deco.png",
                "زخرفة الشارة"),

            # ── editable text layers ──────────────────────────────────────────
            # عاجل badge text  (x=837 y=451)
            txt(837, 451, "عــاجل", 30, "#ffffff", "شارة عاجل",
                fontStyle="bold"),

            # Main headline  (x=244 y=548 w=712)
            txt(244, 548, "عنوان الخبر العاجل", 44, "#ffffff",
                "العنوان الرئيسي",
                width=712, align="right", fontStyle="bold"),

            # Source  (x=250 y=806)
            txt(250, 806, "المصدر", 22, "#ffffff", "المصدر"),

            # Date  (x=532 y=973)
            txt(532, 973, "التاريخ", 18, "#cccccc", "التاريخ"),
        ]),
    },
]


# ---------------------------------------------------------------------------
# Management command
# ---------------------------------------------------------------------------

class Command(BaseCommand):
    help = (
        "Seed the 3 real production photo templates "
        "(تصريح, تصريح الأخبار, عاجل) with separated design layers."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--clear", action="store_true",
            help="Delete existing real templates (matched by title) before seeding",
        )
        parser.add_argument(
            "--update", action="store_true",
            help="Update template_data if template already exists",
        )

    def handle(self, *args, **options):
        if options["clear"]:
            titles = [t["title"] for t in REAL_TEMPLATES]
            count = DesignTemplate.objects.filter(title__in=titles).count()
            DesignTemplate.objects.filter(title__in=titles).delete()
            self.stdout.write(self.style.WARNING(f"Deleted {count} real template(s)."))

        try:
            admin = User.objects.filter(role="admin").first()
        except Exception:
            admin = None

        created = updated = skipped = 0

        for t in REAL_TEMPLATES:
            obj, new = DesignTemplate.objects.get_or_create(
                title=t["title"],
                defaults={
                    "description":   t["description"],
                    "template_type": t["template_type"],
                    "status":        t["status"],
                    "tags":          t["tags"],
                    "template_data": t["template_data"],
                    "created_by":    admin,
                },
            )

            if new:
                created += 1
                self.stdout.write(f"  ✓  Created  — {obj.title}")
            elif options["update"]:
                obj.template_data = t["template_data"]
                obj.description   = t["description"]
                obj.save(update_fields=["template_data", "description", "updated_at"])
                updated += 1
                self.stdout.write(f"  ↺  Updated  — {obj.title}")
            else:
                skipped += 1
                self.stdout.write(
                    f"  –  Skipped  — {obj.title} (use --update to overwrite)"
                )

        self.stdout.write(self.style.SUCCESS(
            f"\nDone — {created} created, {updated} updated, {skipped} skipped."
        ))
