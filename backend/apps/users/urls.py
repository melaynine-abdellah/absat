"""
Auth-related URL patterns — mounted at /api/auth/
"""
from django.urls import path
from .views import (
    LoginView, LogoutView, CurrentUserView, RegisterView,
    VerifyEmailView, ResendVerificationView,
)

urlpatterns = [
    path('login/',                 LoginView.as_view(),              name='auth_login'),
    path('logout/',                LogoutView.as_view(),             name='auth_logout'),
    path('me/',                    CurrentUserView.as_view(),        name='auth_me'),
    path('register/',              RegisterView.as_view(),           name='auth_register'),
    path('verify-email/',          VerifyEmailView.as_view(),        name='verify_email'),
    path('resend-verification/',   ResendVerificationView.as_view(), name='resend_verification'),
]
