from django.urls import path
from .views import TranscriptionJobListView, TranscriptionJobDetailView

urlpatterns = [
    path('', TranscriptionJobListView.as_view(), name='transcription_list'),
    path('<int:pk>/', TranscriptionJobDetailView.as_view(), name='transcription_detail'),
]
