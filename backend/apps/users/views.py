from rest_framework import status, generics
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.exceptions import TokenError

from .models import User
from .serializers import LoginSerializer, RegisterSerializer, UserSerializer, UserUpdateSerializer
from .permissions import IsAdmin


class LoginView(APIView):
    """
    POST /api/auth/login/
    Authenticate with email + password; receive JWT access + refresh tokens.
    """
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)

        user = serializer.validated_data['user']

        if not user.email_verified:
            return Response(
                {
                    'detail': 'Email address not verified. Please check your inbox for the verification link.',
                    'code': 'email_not_verified',
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        tokens = serializer.get_tokens(user)

        try:
            from apps.activity.utils import log_activity
            log_activity(
                user=user,
                action='login',
                description=f'{user.full_name} logged in.',
                object_type='user',
                object_id=user.id,
                request=request,
            )
        except Exception:
            pass

        return Response({
            'access': tokens['access'],
            'refresh': tokens['refresh'],
            'user': {
                'id': user.id,
                'email': user.email,
                'full_name': user.full_name,
                'role': user.role,
                'avatar': request.build_absolute_uri(user.avatar.url) if user.avatar else None,
            },
        }, status=status.HTTP_200_OK)


class LogoutView(APIView):
    """
    POST /api/auth/logout/
    Blacklist the provided refresh token.
    Body: { "refresh": "<refresh_token>" }
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        refresh_token = request.data.get('refresh')
        if not refresh_token:
            return Response({'detail': 'Refresh token is required.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            token = RefreshToken(refresh_token)
            token.blacklist()
        except TokenError as e:
            return Response({'detail': str(e)}, status=status.HTTP_400_BAD_REQUEST)

        try:
            from apps.activity.utils import log_activity
            log_activity(
                user=request.user,
                action='logout',
                description=f'{request.user.full_name} logged out.',
                object_type='user',
                object_id=request.user.id,
                request=request,
            )
        except Exception:
            pass

        return Response({'detail': 'Successfully logged out.'}, status=status.HTTP_200_OK)


class CurrentUserView(APIView):
    """
    GET  /api/auth/me/  — Return the currently authenticated user.
    PATCH /api/auth/me/ — Update own profile (full_name, avatar).
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        serializer = UserSerializer(request.user, context={'request': request})
        return Response(serializer.data)

    def patch(self, request):
        serializer = UserUpdateSerializer(
            request.user,
            data=request.data,
            partial=True,
            context={'request': request},
        )
        serializer.is_valid(raise_exception=True)
        # Non-admins cannot change their own role or is_active status
        if request.user.role != 'admin':
            serializer.validated_data.pop('role', None)
            serializer.validated_data.pop('is_active', None)
        serializer.save()
        return Response(UserSerializer(request.user, context={'request': request}).data)


class RegisterView(APIView):
    """
    POST /api/auth/register/
    Admin-only: create a new user account.
    """
    permission_classes = [IsAdmin]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        user = serializer.save()

        try:
            from apps.activity.utils import log_activity
            log_activity(
                user=request.user,
                action='user_create',
                description=f'User {user.full_name} ({user.email}) created.',
                object_type='user',
                object_id=user.id,
                request=request,
            )
        except Exception:
            pass

        return Response(UserSerializer(user, context={'request': request}).data, status=status.HTTP_201_CREATED)


class UserListView(generics.ListCreateAPIView):
    """
    GET  /api/users/ — List all users (admin only).
    POST /api/users/ — Create a user (admin only).
    """
    permission_classes = [IsAdmin]
    queryset = User.objects.all()
    filterset_fields = ['role', 'is_active']
    search_fields = ['email', 'full_name']
    ordering_fields = ['date_joined', 'full_name', 'role']
    ordering = ['-date_joined']

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return RegisterSerializer
        return UserSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        output = UserSerializer(serializer.instance, context=self.get_serializer_context())
        return Response(output.data, status=status.HTTP_201_CREATED)

    def perform_create(self, serializer):
        user = serializer.save()
        try:
            from apps.activity.utils import log_activity
            log_activity(
                user=self.request.user,
                action='user_create',
                description=f'User {user.full_name} ({user.email}) created.',
                object_type='user',
                object_id=user.id,
                request=self.request,
            )
        except Exception:
            pass
        try:
            from .emails import send_verification_email
            send_verification_email(user)
        except Exception:
            pass


class UserDetailView(generics.RetrieveUpdateDestroyAPIView):
    """
    GET    /api/users/{id}/ — Retrieve a user (admin only).
    PUT    /api/users/{id}/ — Full update (admin only).
    PATCH  /api/users/{id}/ — Partial update (admin only).
    DELETE /api/users/{id}/ — Delete a user (admin only).
    """
    permission_classes = [IsAdmin]
    queryset = User.objects.all()

    def get_serializer_class(self):
        if self.request.method in ('PUT', 'PATCH'):
            return UserUpdateSerializer
        return UserSerializer

    def perform_update(self, serializer):
        user = serializer.save()
        try:
            from apps.activity.utils import log_activity
            log_activity(
                user=self.request.user,
                action='user_update',
                description=f'User {user.full_name} ({user.email}) updated.',
                object_type='user',
                object_id=user.id,
                request=self.request,
            )
        except Exception:
            pass

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        self.perform_destroy(instance)
        return Response({'detail': 'User deleted successfully.'}, status=status.HTTP_200_OK)


class VerifyEmailView(APIView):
    """
    GET /api/auth/verify-email/?token=<uuid>
    Activates an account when the user clicks the link from their email.
    """
    permission_classes = [AllowAny]

    def get(self, request):
        import uuid as uuid_mod
        from datetime import timedelta
        from django.utils import timezone

        token_str = request.query_params.get('token', '')
        if not token_str:
            return Response({'detail': 'Verification token is required.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            token_uuid = uuid_mod.UUID(token_str)
            user = User.objects.get(verification_token=token_uuid, email_verified=False)
        except (ValueError, User.DoesNotExist):
            return Response({'detail': 'Invalid or expired verification link.'}, status=status.HTTP_400_BAD_REQUEST)

        if user.verification_sent_at and timezone.now() - user.verification_sent_at > timedelta(hours=72):
            return Response(
                {'detail': 'This verification link has expired. Please request a new one.', 'code': 'token_expired'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user.email_verified = True
        user.verification_token = None
        user.verification_sent_at = None
        user.save(update_fields=['email_verified', 'verification_token', 'verification_sent_at'])

        return Response({'detail': 'Email verified successfully. You can now sign in.'})


class ResendVerificationView(APIView):
    """
    POST /api/auth/resend-verification/
    Body: { "email": "user@example.com" }
    Re-sends the verification email. Always returns 200 to avoid user enumeration.
    """
    permission_classes = [AllowAny]

    def post(self, request):
        email = request.data.get('email', '').lower().strip()
        if not email:
            return Response({'detail': 'Email is required.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            user = User.objects.get(email=email, email_verified=False)
            from .emails import send_verification_email
            send_verification_email(user)
        except User.DoesNotExist:
            pass  # Reveal nothing

        return Response({
            'detail': 'If that email belongs to an unverified account, a new verification link has been sent.',
        })
