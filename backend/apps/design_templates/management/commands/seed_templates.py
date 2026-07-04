from django.core.management.base import BaseCommand
from apps.design_templates.models import DesignTemplate
from apps.users.models import User


# ---------------------------------------------------------------------------
# Konva canvas JSON helpers
# ---------------------------------------------------------------------------

def rect(x, y, w, h, fill, **kw):
    return {"attrs": {"x": x, "y": y, "width": w, "height": h, "fill": fill, **kw}, "className": "Rect"}


def text(x, y, content, font_size, fill, **kw):
    return {"attrs": {"x": x, "y": y, "text": content, "fontSize": font_size, "fill": fill,
                      "fontFamily": "Arial", **kw}, "className": "Text"}


def line(points, stroke, stroke_width=2, **kw):
    return {"attrs": {"points": points, "stroke": stroke, "strokeWidth": stroke_width, **kw}, "className": "Line"}


def stage(width, height, children):
    return {
        "attrs": {"width": width, "height": height},
        "className": "Stage",
        "children": [{"attrs": {}, "className": "Layer", "children": children}],
    }


# ---------------------------------------------------------------------------
# Template definitions
# ---------------------------------------------------------------------------

TEMPLATES = [

    # ── 1. Breaking News Banner ──────────────────────────────────────────────
    {
        "title": "Breaking News Banner",
        "description": "Bold lower-third breaking news graphic with red accent strip and ticker area. Ideal for live news broadcasts.",
        "template_type": "news_image",
        "status": "published",
        "tags": "breaking news,lower third,broadcast,live",
        "template_data": stage(1280, 720, [
            # Background
            rect(0, 0, 1280, 720, "#0d1117"),
            # Dark gradient overlay at bottom
            rect(0, 530, 1280, 190, "#111827"),
            # Red accent bar
            rect(0, 530, 1280, 8, "#dc2626"),
            # Breaking label background
            rect(40, 548, 220, 52, "#dc2626"),
            # Breaking label text
            text(52, 561, "BREAKING", 22, "#ffffff", fontStyle="bold", letterSpacing=3),
            # Headline area
            rect(272, 548, 960, 52, "#1f2937"),
            text(285, 557, "HEADLINE TEXT GOES HERE — EDIT TO CUSTOMIZE", 24, "#f9fafb", fontStyle="bold"),
            # Ticker bar
            rect(0, 610, 1280, 44, "#1e3a5f"),
            rect(0, 610, 140, 44, "#1d4ed8"),
            text(14, 622, "LIVE", 20, "#ffffff", fontStyle="bold", letterSpacing=4),
            text(158, 622, "Sub-headline or ticker text — region, date, source", 18, "#cbd5e1"),
            # Channel logo placeholder
            rect(1180, 535, 80, 80, "#1d4ed8", cornerRadius=6),
            text(1193, 565, "LOGO", 14, "#ffffff", fontStyle="bold"),
            # Top watermark strip
            rect(0, 0, 1280, 4, "#dc2626"),
        ]),
    },

    # ── 2. Interview Lower Third ─────────────────────────────────────────────
    {
        "title": "Interview Name Plate",
        "description": "Clean lower-third name/title card for interview segments. Two-line layout with a brand accent.",
        "template_type": "news_image",
        "status": "published",
        "tags": "interview,name plate,lower third,on-screen text",
        "template_data": stage(1280, 720, [
            rect(0, 0, 1280, 720, "#0f172a"),
            # Subtle background graphic
            rect(0, 600, 1280, 120, "#1e293b"),
            rect(0, 600, 6, 120, "#3b82f6"),
            # Name block
            rect(30, 612, 520, 36, "#1d4ed8", cornerRadius=4),
            text(44, 620, "GUEST FULL NAME", 20, "#ffffff", fontStyle="bold", letterSpacing=1),
            # Title block
            rect(30, 654, 520, 28, "#0f172a"),
            text(44, 658, "Job Title · Organisation · Location", 16, "#94a3b8"),
            # Accent dots
            rect(560, 618, 8, 8, "#60a5fa", cornerRadius=4),
            rect(574, 618, 8, 8, "#3b82f6", cornerRadius=4),
            rect(588, 618, 8, 8, "#1d4ed8", cornerRadius=4),
        ]),
    },

    # ── 3. News Studio Backdrop ──────────────────────────────────────────────
    {
        "title": "News Studio Backdrop",
        "description": "Professional news studio virtual background with channel branding, date bar, and headline area.",
        "template_type": "news_image",
        "status": "published",
        "tags": "studio,backdrop,background,broadcast,virtual",
        "template_data": stage(1280, 720, [
            # Deep blue bg
            rect(0, 0, 1280, 720, "#0c1445"),
            # Left accent panel
            rect(0, 0, 320, 720, "#0a1128"),
            rect(320, 0, 4, 720, "#3b82f6"),
            # Grid lines (decorative)
            *[rect(340 + i * 60, 0, 1, 720, "#1e3a5f") for i in range(16)],
            *[rect(340, j * 60, 940, 1, "#1e3a5f") for j in range(13)],
            # Channel name
            text(36, 80, "CHANNEL", 42, "#3b82f6", fontStyle="bold", letterSpacing=6),
            text(36, 130, "NEWS NETWORK", 22, "#64748b", letterSpacing=8),
            # Divider
            rect(36, 165, 200, 3, "#3b82f6"),
            # Date / time
            text(36, 185, "DATE & TIME", 15, "#64748b", letterSpacing=2),
            # Section labels
            text(36, 400, "LIVE", 18, "#ef4444", fontStyle="bold", letterSpacing=4),
            text(36, 430, "Coverage", 14, "#94a3b8"),
            # Bottom headline ticker
            rect(0, 650, 1280, 70, "#0d1117"),
            rect(0, 650, 180, 70, "#1d4ed8"),
            text(18, 672, "TODAY", 20, "#ffffff", fontStyle="bold"),
            text(196, 668, "MAIN HEADLINE — EDIT WITH YOUR STORY TITLE", 22, "#f8fafc", fontStyle="bold"),
        ]),
    },

    # ── 4. Social Breaking News (Square) ────────────────────────────────────
    {
        "title": "Social — Breaking News Card",
        "description": "High-impact 1080×1080 social media card for breaking news. Designed for Instagram, Twitter/X, and Facebook.",
        "template_type": "social_post",
        "status": "published",
        "tags": "social media,breaking news,instagram,square,bold",
        "template_data": stage(1080, 1080, [
            # Background
            rect(0, 0, 1080, 1080, "#0f172a"),
            # Top accent bar
            rect(0, 0, 1080, 8, "#ef4444"),
            # Large decorative circle
            rect(540, 300, 1, 1, "#1e293b"),  # placeholder centre mark
            # Breaking pill
            rect(80, 80, 280, 64, "#ef4444", cornerRadius=32),
            text(110, 100, "⚡  BREAKING", 24, "#ffffff", fontStyle="bold", letterSpacing=2),
            # Main headline
            text(80, 200, "YOUR HEADLINE", 72, "#f8fafc", fontStyle="bold", width=920),
            text(80, 300, "GOES HERE", 72, "#f8fafc", fontStyle="bold"),
            # Divider
            rect(80, 400, 920, 4, "#3b82f6"),
            # Sub-headline / detail
            text(80, 428, "Subheadline or key detail — keep it short and punchy for maximum impact", 28, "#94a3b8", width=920),
            # Category tag
            rect(80, 520, 200, 44, "#1d4ed8", cornerRadius=6),
            text(96, 532, "CATEGORY", 20, "#ffffff", fontStyle="bold"),
            # Source / date line
            text(80, 590, "SOURCE  ·  DATE  ·  TIME", 22, "#475569", letterSpacing=2),
            # Bottom bar
            rect(0, 980, 1080, 100, "#111827"),
            rect(0, 980, 6, 100, "#ef4444"),
            text(26, 1005, "CHANNEL NAME", 28, "#f8fafc", fontStyle="bold"),
            text(26, 1042, "@handle  |  channel.com", 20, "#64748b"),
            # Logo placeholder
            rect(940, 990, 100, 70, "#1d4ed8", cornerRadius=8),
            text(960, 1015, "LOGO", 18, "#ffffff", fontStyle="bold"),
        ]),
    },

    # ── 5. Social Quote Card ─────────────────────────────────────────────────
    {
        "title": "Social — Quote Card",
        "description": "Elegant quote/statement card for social media. Perfect for sharing interview excerpts, expert opinions, and key statements.",
        "template_type": "social_post",
        "status": "published",
        "tags": "quote,social media,statement,interview,opinion",
        "template_data": stage(1080, 1080, [
            rect(0, 0, 1080, 1080, "#1e1b4b"),
            # Decorative corner blocks
            rect(0, 0, 220, 220, "#312e81"),
            rect(860, 860, 220, 220, "#312e81"),
            # Large quote mark
            text(60, 30, "“", 200, "#4f46e5", fontStyle="bold"),
            # Quote text area
            rect(80, 240, 920, 4, "#6366f1"),
            text(80, 268, "YOUR QUOTE OR KEY STATEMENT", 44, "#f8fafc", fontStyle="bold", width=920),
            text(80, 360, "GOES ON THIS LINE", 44, "#f8fafc", fontStyle="bold"),
            text(80, 460, "and continues here if needed", 36, "#a5b4fc", width=920),
            rect(80, 570, 920, 4, "#6366f1"),
            # Attribution
            text(80, 600, "— Speaker Full Name", 32, "#f8fafc", fontStyle="bold"),
            text(80, 648, "Title · Organisation", 24, "#818cf8"),
            # Context chip
            rect(80, 706, 300, 52, "#4f46e5", cornerRadius=26),
            text(104, 718, "Context or event name", 20, "#e0e7ff"),
            # Bottom row
            rect(0, 980, 1080, 100, "#0f0e1a"),
            text(40, 1010, "CHANNEL NAME", 28, "#a5b4fc", fontStyle="bold"),
            text(40, 1048, "channel.com  ·  @handle", 20, "#4338ca"),
            text(760, 1020, "DATE", 22, "#4338ca", letterSpacing=3),
        ]),
    },

    # ── 6. Social Event Announcement ────────────────────────────────────────
    {
        "title": "Social — Event Announcement",
        "description": "Bold event/programme announcement card for social media. Includes date, time, and location fields.",
        "template_type": "social_post",
        "status": "published",
        "tags": "event,announcement,social media,promo,schedule",
        "template_data": stage(1080, 1080, [
            rect(0, 0, 1080, 1080, "#064e3b"),
            # Top decorative bar
            rect(0, 0, 1080, 10, "#10b981"),
            # Diagonal accent
            rect(0, 0, 400, 1080, "#065f46"),
            # Event label
            rect(60, 80, 240, 56, "#10b981", cornerRadius=6),
            text(76, 95, "EVENT", 28, "#ffffff", fontStyle="bold", letterSpacing=5),
            # Main title
            text(60, 180, "EVENT TITLE", 76, "#f0fdf4", fontStyle="bold"),
            text(60, 272, "GOES HERE", 76, "#6ee7b7", fontStyle="bold"),
            # Divider line
            rect(60, 380, 500, 4, "#10b981"),
            # Date block
            rect(60, 410, 56, 56, "#10b981", cornerRadius=8),
            text(68, 422, "📅", 28, "#ffffff"),
            text(130, 418, "DATE", 26, "#f0fdf4", fontStyle="bold"),
            text(130, 452, "Day, Month Year", 20, "#6ee7b7"),
            # Time block
            rect(60, 490, 56, 56, "#10b981", cornerRadius=8),
            text(68, 502, "🕐", 28, "#ffffff"),
            text(130, 498, "TIME", 26, "#f0fdf4", fontStyle="bold"),
            text(130, 532, "00:00 — 00:00 (timezone)", 20, "#6ee7b7"),
            # Location block
            rect(60, 570, 56, 56, "#10b981", cornerRadius=8),
            text(68, 582, "📍", 28, "#ffffff"),
            text(130, 578, "LOCATION", 26, "#f0fdf4", fontStyle="bold"),
            text(130, 612, "Venue · City · Country", 20, "#6ee7b7"),
            # CTA button
            rect(60, 680, 380, 72, "#f0fdf4", cornerRadius=36),
            text(100, 700, "Register / Watch Live →", 26, "#065f46", fontStyle="bold"),
            # Bottom
            rect(0, 980, 1080, 100, "#022c22"),
            text(40, 1010, "CHANNEL NAME", 28, "#34d399", fontStyle="bold"),
            text(40, 1048, "channel.com  ·  @handle", 20, "#065f46"),
        ]),
    },

    # ── 7. Video Title Card ──────────────────────────────────────────────────
    {
        "title": "Video — Cinematic Title Card",
        "description": "Full-HD 1920×1080 cinematic opening title card. Dark letterbox style with bold centred typography.",
        "template_type": "video",
        "status": "published",
        "tags": "video,title card,intro,cinematic,opener",
        "template_data": stage(1920, 1080, [
            rect(0, 0, 1920, 1080, "#050505"),
            # Letterbox bars
            rect(0, 0, 1920, 120, "#000000"),
            rect(0, 960, 1920, 120, "#000000"),
            # Centre glow (represented as a large low-opacity rect)
            rect(560, 300, 800, 480, "#0a0a0a"),
            # Accent line top
            rect(760, 348, 400, 3, "#c8a96e"),
            # Episode / series label
            text(960, 370, "SERIES TITLE  ·  EPISODE 00", 24, "#c8a96e",
                 fontStyle="bold", letterSpacing=6, align="center", width=1, offsetX=-1),
            # Main title (centred)
            text(200, 430, "YOUR FILM OR PROGRAMME", 96, "#f8f8f8",
                 fontStyle="bold", align="center", width=1520),
            text(200, 540, "TITLE GOES HERE", 96, "#f8f8f8",
                 fontStyle="bold", align="center", width=1520),
            # Accent line bottom
            rect(760, 650, 400, 3, "#c8a96e"),
            # Tagline
            text(460, 672, "Tagline or brief description of the content piece", 28, "#888888",
                 align="center", width=1000),
            # Production credit
            text(760, 900, "PRODUCTION HOUSE  ·  YEAR", 20, "#555555",
                 letterSpacing=4, align="center", width=400),
        ]),
    },

    # ── 8. Video Lower Third — Stats ────────────────────────────────────────
    {
        "title": "Video — Stats & Numbers Lower Third",
        "description": "Animated-style lower-third for presenting statistics, scores, or key numbers during a video programme.",
        "template_type": "video",
        "status": "published",
        "tags": "video,lower third,stats,numbers,data,sport",
        "template_data": stage(1920, 1080, [
            rect(0, 0, 1920, 1080, "#0f172a"),
            # Bottom panel
            rect(0, 840, 1920, 240, "#0a0f1e"),
            rect(0, 840, 1920, 4, "#f59e0b"),
            # Stat block 1
            rect(60, 870, 280, 130, "#1e293b", cornerRadius=8),
            rect(60, 870, 6, 130, "#f59e0b", cornerRadius=3),
            text(82, 888, "00", 60, "#f8fafc", fontStyle="bold"),
            text(82, 952, "STAT LABEL", 18, "#94a3b8", letterSpacing=2),
            # Stat block 2
            rect(380, 870, 280, 130, "#1e293b", cornerRadius=8),
            rect(380, 870, 6, 130, "#3b82f6", cornerRadius=3),
            text(402, 888, "00%", 60, "#f8fafc", fontStyle="bold"),
            text(402, 952, "STAT LABEL", 18, "#94a3b8", letterSpacing=2),
            # Stat block 3
            rect(700, 870, 280, 130, "#1e293b", cornerRadius=8),
            rect(700, 870, 6, 130, "#10b981", cornerRadius=3),
            text(722, 888, "00K", 60, "#f8fafc", fontStyle="bold"),
            text(722, 952, "STAT LABEL", 18, "#94a3b8", letterSpacing=2),
            # Separator
            rect(1020, 870, 2, 130, "#334155"),
            # Headline area
            text(1060, 880, "HEADLINE OR CONTEXT", 36, "#f8fafc", fontStyle="bold", width=800),
            text(1060, 930, "Supporting detail or source attribution line", 24, "#64748b", width=800),
            # Live bug
            rect(1820, 848, 80, 36, "#ef4444", cornerRadius=4),
            text(1826, 856, "LIVE", 20, "#ffffff", fontStyle="bold", letterSpacing=3),
        ]),
    },

    # ── 9. News Image — Data Infographic ────────────────────────────────────
    {
        "title": "News — Data Infographic Panel",
        "description": "Clean infographic layout for presenting poll results, election data, or survey findings.",
        "template_type": "news_image",
        "status": "published",
        "tags": "infographic,data,poll,election,chart,results",
        "template_data": stage(1280, 720, [
            rect(0, 0, 1280, 720, "#f8fafc"),
            # Header band
            rect(0, 0, 1280, 90, "#1e3a5f"),
            rect(0, 88, 1280, 4, "#3b82f6"),
            text(40, 22, "DATA / INFOGRAPHIC", 14, "#93c5fd", letterSpacing=4, fontStyle="bold"),
            text(40, 44, "HEADLINE OF THE DATA STORY", 32, "#f8fafc", fontStyle="bold"),
            # Source tag
            rect(1080, 22, 180, 40, "#1d4ed8", cornerRadius=6),
            text(1094, 32, "SOURCE NAME", 14, "#bfdbfe", fontStyle="bold"),
            # Bar chart columns (5 bars)
            *[rect(60 + i * 200, 560 - h, 120, h, c, cornerRadius=4)
              for i, (h, c) in enumerate([
                  (300, "#3b82f6"), (200, "#10b981"), (380, "#f59e0b"),
                  (150, "#ef4444"), (260, "#8b5cf6"),
              ])],
            # Bar labels
            *[text(60 + i * 200, 574, lbl, 16, "#475569", fontStyle="bold")
              for i, lbl in enumerate(["Option A", "Option B", "Option C", "Option D", "Option E"])],
            # Value labels above bars
            *[text(60 + i * 200 + 10, 560 - h - 26, val, 18, "#1e3a5f", fontStyle="bold")
              for i, (h, val) in enumerate([(300, "30%"), (200, "20%"), (380, "38%"), (150, "15%"), (260, "26%")])],
            # Y-axis line
            rect(50, 160, 2, 400, "#cbd5e1"),
            rect(50, 560, 1150, 2, "#cbd5e1"),
            # Footer
            rect(0, 680, 1280, 40, "#1e3a5f"),
            text(40, 690, "Figures are illustrative — replace with real data", 14, "#93c5fd"),
            text(1060, 690, "channel.com", 14, "#93c5fd"),
        ]),
    },

]


class Command(BaseCommand):
    help = "Seed the database with starter design templates"

    def add_arguments(self, parser):
        parser.add_argument("--clear", action="store_true", help="Delete existing templates first")

    def handle(self, *args, **options):
        if options["clear"]:
            count = DesignTemplate.objects.count()
            DesignTemplate.objects.all().delete()
            self.stdout.write(self.style.WARNING(f"Deleted {count} existing template(s)."))

        try:
            admin = User.objects.filter(role="admin").first()
        except Exception:
            admin = None

        created = 0
        for t in TEMPLATES:
            obj, new = DesignTemplate.objects.get_or_create(
                title=t["title"],
                defaults={
                    "description": t["description"],
                    "template_type": t["template_type"],
                    "status": t["status"],
                    "tags": t["tags"],
                    "template_data": t["template_data"],
                    "created_by": admin,
                },
            )
            if new:
                created += 1
                self.stdout.write(f"  ✓  {obj.title}")
            else:
                self.stdout.write(f"  –  {obj.title} (already exists, skipped)")

        self.stdout.write(self.style.SUCCESS(f"\nDone — {created} new template(s) created."))
