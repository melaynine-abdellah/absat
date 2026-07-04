from django.urls import path
from .views import VoiceCloneJobListView, VoiceCloneJobDetailView, VoiceCloneProvidersView

urlpatterns = [
    path('', VoiceCloneJobListView.as_view(), name='voice_clone_list'),
    path('providers/', VoiceCloneProvidersView.as_view(), name='voice_clone_providers'),
    path('<int:pk>/', VoiceCloneJobDetailView.as_view(), name='voice_clone_detail'),
]
