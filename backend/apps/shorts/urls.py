from django.urls import path
from .views import ShortsJobListView, ShortsJobDetailView

urlpatterns = [
    path('', ShortsJobListView.as_view(), name='shorts_job_list'),
    path('<int:pk>/', ShortsJobDetailView.as_view(), name='shorts_job_detail'),
]
