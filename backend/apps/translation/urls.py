from django.urls import path
from .views import TranslationJobListView, TranslationJobDetailView

urlpatterns = [
    path('', TranslationJobListView.as_view(), name='translation_list'),
    path('<int:pk>/', TranslationJobDetailView.as_view(), name='translation_detail'),
]
