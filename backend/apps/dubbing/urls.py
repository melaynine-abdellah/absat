from django.urls import path
from .views import DubbingJobListView, DubbingJobDetailView, DubbingVoicesView

urlpatterns = [
    path('', DubbingJobListView.as_view(), name='dubbing_list'),
    path('voices/', DubbingVoicesView.as_view(), name='dubbing_voices'),
    path('<int:pk>/', DubbingJobDetailView.as_view(), name='dubbing_detail'),
]
