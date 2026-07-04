"""
User management URL patterns — mounted at /api/users/
"""
from django.urls import path
from .views import UserListView, UserDetailView
from apps.activity.admin_views import UserBulkActionView

urlpatterns = [
    path('', UserListView.as_view(), name='user_list'),
    path('bulk/', UserBulkActionView.as_view(), name='user_bulk_action'),
    path('<int:pk>/', UserDetailView.as_view(), name='user_detail'),
]
