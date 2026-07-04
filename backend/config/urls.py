"""
Root URL configuration for the media production platform.
"""
from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static
from rest_framework_simplejwt.views import TokenRefreshView

urlpatterns = [
    # Django admin
    path('admin/', admin.site.urls),

    # Auth endpoints (login, logout, me)
    path('api/auth/', include('apps.users.urls')),

    # User management (list, detail)
    path('api/users/', include('apps.users.urls_users')),

    # JWT token refresh
    path('api/token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),

    # Feature endpoints
    path('api/templates/', include('apps.design_templates.urls')),
    path('api/projects/', include('apps.projects.urls')),
    path('api/media/', include('apps.media_assets.urls')),
    path('api/transcription/', include('apps.transcription.urls')),
    path('api/translation/', include('apps.translation.urls')),
    path('api/video/', include('apps.video.urls')),
    path('api/dubbing/', include('apps.dubbing.urls')),
    path('api/voice-clone/', include('apps.voice_cloning.urls')),
    path('api/live-translate/', include('apps.live_translate.urls')),
    path('api/shorts/', include('apps.shorts.urls')),
    path('api/', include('apps.editor_api.urls')),

    # Admin stats & activity
    path('api/admin/', include('apps.activity.urls')),

    # AI Editorial Assistant (editor only)
    path('api/editorial/', include('apps.editorial.urls')),
]

# Range-aware serving for editor uploads — must come BEFORE the static() fallback
# so Remotion's audio/video seek requests get proper 206 responses.
from apps.editor_api.views import serve_editor_media  # noqa: E402
urlpatterns += [
    path('media/editor_uploads/<str:name>', serve_editor_media, name='serve_editor_media'),
]

# Serve remaining media and static files during development
if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
    urlpatterns += static(settings.STATIC_URL, document_root=settings.STATIC_ROOT)
