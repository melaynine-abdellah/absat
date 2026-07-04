from django.urls import path
from .views import LiveTranslateChunkView

urlpatterns = [
    path('chunk/', LiveTranslateChunkView.as_view(), name='live_translate_chunk'),
]
