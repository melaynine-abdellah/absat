from django.urls import path

from . import views

# NOTE: the editor calls these WITHOUT a trailing slash, so the patterns must
# match exactly (no APPEND_SLASH redirect, which would break POST/PUT).
urlpatterns = [
    path("uploads/presign", views.presign, name="editor_presign"),
    path("uploads/url", views.url_import, name="editor_url_import"),
    path("uploads/put/<str:name>", views.put_file, name="editor_put_file"),
    path("pexels", views.pexels_photos, name="editor_pexels"),
    path("pexels-videos", views.pexels_videos, name="editor_pexels_videos"),
    path("audio/music", views.audio_music, name="editor_audio_music"),
    path("audio/sfx", views.audio_sfx, name="editor_audio_sfx"),
    path("voices", views.voices, name="editor_voices"),
    path("generate-voice", views.generate_voice, name="editor_generate_voice"),
    path("transcribe", views.transcribe, name="editor_transcribe"),
    path("render", views.render, name="editor_render"),
    path("render/<str:job_id>", views.render, name="editor_render_status"),
]

# These are registered in config/urls.py at /media/editor_uploads/<name>
# (before the static() fallback) so Range requests work for the Remotion player.
