from django.urls import path
from .views import MediaAssetListView, MediaAssetDetailView

urlpatterns = [
    path('', MediaAssetListView.as_view(), name='media_asset_list'),
    path('<int:pk>/', MediaAssetDetailView.as_view(), name='media_asset_detail'),
]
