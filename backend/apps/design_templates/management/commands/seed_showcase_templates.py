from django.core.management.base import BaseCommand
from apps.design_templates.models import DesignTemplate
from apps.users.models import User


# ---------------------------------------------------------------------------
# Showcase templates
#
# A clean, image-free set of published templates that populate the public
# landing-page marquee ("Des modèles professionnels prêts"). Each one uses the
# simple {canvas, bgColor, elements} schema the editor understands, so they are
# genuinely openable — not just decorative rows.
#
# Two extra keys are stored on template_data for the public showcase endpoint:
#   accent   — primary brand colour used by the mini-preview
#   variant  — which mini layout the landing card renders
# The editor ignores unknown top-level keys, so this is safe.
# ---------------------------------------------------------------------------

def card(title, description, template_type, variant, accent, bg, canvas, elements, tags):
    return {
        "title": title,
        "description": description,
        "template_type": template_type,
        "status": "published",
        "tags": tags,
        "template_data": {
            "canvas": canvas,
            "bgColor": bg,
            "accent": accent,
            "variant": variant,
            "elements": elements,
        },
    }


def text(eid, x, y, content, size, fill, width, **kw):
    return {
        "id": eid, "type": "text", "x": x, "y": y, "text": content,
        "fontSize": size, "fontFamily": "Arial, sans-serif",
        "fill": fill, "opacity": 1, "draggable": True, "width": width, **kw,
    }


def rect(eid, x, y, w, h, fill, draggable=False):
    return {
        "id": eid, "type": "rect", "x": x, "y": y,
        "width": w, "height": h, "fill": fill, "opacity": 1, "draggable": draggable,
    }


NEWS = {"width": 1200, "height": 675}
SQUARE = {"width": 1080, "height": 1080}
VIDEO = {"width": 1920, "height": 1080}

SHOWCASE_TEMPLATES = [
    card(
        "قالب الأخبار", "قالب خبر احترافي بعنوان رئيسي وتفاصيل.",
        "news_image", "headline", "#2D8FC4", "#0C1622", NEWS,
        [
            text("headline", 60, 70, "عنوان الخبر هنا", 64, "#F0F0F4", 1000),
            text("subline", 60, 170, "تفاصيل الخبر والمعلومات الإضافية", 32, "#9AA7B5", 760),
            rect("accent-bar", 0, 667, 1200, 8, "#2D8FC4"),
        ],
        "أخبار,news,headline,showcase",
    ),
    card(
        "خبر عاجل", "بطاقة خبر عاجل بشريط LIVE لافت.",
        "news_image", "breaking", "#F43F5E", "#1A0E12", NEWS,
        [
            rect("live-bar", 0, 0, 1200, 86, "#F43F5E"),
            text("live", 48, 22, "● عــاجـل", 40, "#FFFFFF", 400, fontStyle="bold"),
            text("headline", 60, 200, "عنوان الخبر العاجل", 60, "#FFFFFF", 1000, fontStyle="bold"),
            text("source", 60, 320, "المصدر · التاريخ", 28, "#E5B3BC", 600),
        ],
        "عاجل,breaking,live,showcase",
    ),
    card(
        "بطاقة اقتباس", "قالب اقتباس أنيق بعلامات تنصيص بارزة.",
        "social_post", "quote", "#8B5CF6", "#15102A", SQUARE,
        [
            text("mark", 80, 120, "”", 260, "#8B5CF6", 400, fontStyle="bold"),
            text("quote", 90, 420, "نص الاقتباس يكتب هنا بخط واضح ومريح للقراءة.", 52, "#F2EEFF", 900),
            text("author", 90, 880, "— اسم المتحدث", 32, "#B9A8E8", 700),
        ],
        "اقتباس,quote,social,showcase",
    ),
    card(
        "منشور اجتماعي", "قالب منشور سوشيال مربّع بعنوان مركزي.",
        "social_post", "social", "#10B981", "#06201A", SQUARE,
        [
            rect("frame", 70, 70, 940, 940, "#0B2E26", draggable=False),
            text("headline", 110, 470, "عنوانك هنا", 88, "#FFFFFF", 860, align="center", fontStyle="bold"),
            text("tag", 110, 620, "#وسم", 36, "#5FE0BE", 860, align="center"),
        ],
        "سوشيال,social,post,showcase",
    ),
    card(
        "بطاقة ضيف", "قالب تقديم ضيف باسم ومنصب.",
        "news_image", "guest", "#F59E0B", "#1E1606", NEWS,
        [
            rect("photo", 60, 120, 360, 440, "#3A2C0E", draggable=False),
            text("name", 470, 200, "اسم الضيف", 56, "#FFFFFF", 660, fontStyle="bold"),
            text("role", 470, 300, "المنصب أو الصفة", 32, "#F4C572", 660),
            rect("accent-bar", 0, 667, 1200, 8, "#F59E0B"),
        ],
        "ضيف,guest,interview,showcase",
    ),
    card(
        "غلاف فيديو", "قالب غلاف فيديو 16:9 بزر تشغيل.",
        "video", "video", "#06B6D4", "#04181E", VIDEO,
        [
            text("headline", 120, 740, "عنوان الفيديو", 96, "#FFFFFF", 1400, fontStyle="bold"),
            text("subline", 120, 880, "وصف قصير للفيديو", 40, "#7FD3E2", 1200),
        ],
        "فيديو,video,cover,showcase",
    ),
    card(
        "غلاف بودكاست", "قالب حلقة بودكاست بموجة صوتية.",
        "social_post", "podcast", "#EC4899", "#260618", SQUARE,
        [
            text("ep", 90, 120, "الحلقة ٠١", 40, "#F6A8CE", 600),
            text("title", 90, 220, "عنوان الحلقة", 80, "#FFFFFF", 900, fontStyle="bold"),
            text("host", 90, 900, "المقدّم · الضيف", 34, "#F6A8CE", 800),
        ],
        "بودكاست,podcast,audio,showcase",
    ),
    card(
        "بطاقة إعلان", "قالب إعلان أو دعوة بنداء واضح.",
        "social_post", "promo", "#6366F1", "#0E0F26", SQUARE,
        [
            text("eyebrow", 90, 140, "إعلان", 36, "#A5A8F5", 700),
            text("headline", 90, 360, "العنوان الرئيسي للإعلان", 76, "#FFFFFF", 900, fontStyle="bold"),
            rect("cta", 90, 760, 420, 110, "#6366F1", draggable=False),
            text("cta-label", 90, 788, "اعرف المزيد", 40, "#FFFFFF", 420, align="center", fontStyle="bold"),
        ],
        "إعلان,promo,announcement,showcase",
    ),
]


class Command(BaseCommand):
    help = "Seed published showcase templates that populate the public landing-page marquee."

    def add_arguments(self, parser):
        parser.add_argument(
            "--clear", action="store_true",
            help="Delete existing showcase templates (matched by title) before seeding",
        )
        parser.add_argument(
            "--update", action="store_true",
            help="Update template_data if a template with the same title already exists",
        )

    def handle(self, *args, **options):
        titles = [t["title"] for t in SHOWCASE_TEMPLATES]

        if options["clear"]:
            count = DesignTemplate.objects.filter(title__in=titles).count()
            DesignTemplate.objects.filter(title__in=titles).delete()
            self.stdout.write(self.style.WARNING(f"Deleted {count} showcase template(s)."))

        admin = (
            User.objects.filter(role="admin").first()
            or User.objects.filter(is_superuser=True).first()
        )

        created = updated = skipped = 0

        for t in SHOWCASE_TEMPLATES:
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
                obj.template_type = t["template_type"]
                obj.status        = t["status"]
                obj.tags          = t["tags"]
                obj.save(update_fields=[
                    "template_data", "description", "template_type",
                    "status", "tags", "updated_at",
                ])
                updated += 1
                self.stdout.write(f"  ↺  Updated  — {obj.title}")
            else:
                skipped += 1
                self.stdout.write(f"  –  Skipped  — {obj.title} (use --update to overwrite)")

        self.stdout.write(self.style.SUCCESS(
            f"\nDone — {created} created, {updated} updated, {skipped} skipped."
        ))
