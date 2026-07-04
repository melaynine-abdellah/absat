from django.urls import path
from .views import VideoJobListView, VideoJobDetailView

urlpatterns = [
    path('', VideoJobListView.as_view(), name='video_job_list'),
    path('<int:pk>/', VideoJobDetailView.as_view(), name='video_job_detail'),
]
