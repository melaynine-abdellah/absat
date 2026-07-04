from django.contrib.auth import authenticate
from rest_framework import serializers
from rest_framework_simplejwt.tokens import RefreshToken

from .models import User


class UserSerializer(serializers.ModelSerializer):
    """Read serializer — safe public representation of a user."""

    class Meta:
        model = User
        fields = ['id', 'email', 'full_name', 'role', 'avatar', 'is_active', 'email_verified', 'date_joined', 'updated_at', 'last_login']
        read_only_fields = ['id', 'date_joined', 'updated_at', 'email_verified', 'last_login']


class LoginSerializer(serializers.Serializer):
    """Write serializer — validates credentials and returns user + JWT tokens."""
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, style={'input_type': 'password'})

    def validate(self, attrs):
        email = attrs.get('email', '').lower().strip()
        password = attrs.get('password', '')

        if not email or not password:
            raise serializers.ValidationError('Email and password are required.')

        user = authenticate(request=self.context.get('request'), username=email, password=password)

        if user is None:
            raise serializers.ValidationError('Invalid email or password.')

        if not user.is_active:
            raise serializers.ValidationError('This account has been deactivated.')

        attrs['user'] = user
        return attrs

    def get_tokens(self, user):
        refresh = RefreshToken.for_user(user)
        return {
            'refresh': str(refresh),
            'access': str(refresh.access_token),
        }


class RegisterSerializer(serializers.ModelSerializer):
    """Write serializer — creates a new user account."""
    password = serializers.CharField(write_only=True, min_length=8, style={'input_type': 'password'})
    password_confirm = serializers.CharField(write_only=True, style={'input_type': 'password'})

    class Meta:
        model = User
        fields = ['email', 'full_name', 'password', 'password_confirm', 'role']
        extra_kwargs = {
            'role': {'required': False},
        }

    def validate_email(self, value):
        value = value.lower().strip()
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError('A user with this email already exists.')
        return value

    def validate(self, attrs):
        if attrs['password'] != attrs.pop('password_confirm'):
            raise serializers.ValidationError({'password_confirm': 'Passwords do not match.'})
        return attrs

    def create(self, validated_data):
        return User.objects.create_user(
            email=validated_data['email'],
            full_name=validated_data['full_name'],
            password=validated_data['password'],
            role=validated_data.get('role', User.ROLE_EDITOR),
            email_verified=False,
        )


class UserUpdateSerializer(serializers.ModelSerializer):
    """Patch serializer — updates mutable user profile fields."""
    password = serializers.CharField(
        write_only=True,
        required=False,
        min_length=8,
        allow_blank=True,
        style={'input_type': 'password'},
    )

    class Meta:
        model = User
        fields = ['full_name', 'avatar', 'is_active', 'role', 'password']
        extra_kwargs = {
            'full_name': {'required': False},
            'avatar': {'required': False},
            'is_active': {'required': False},
            'role': {'required': False},
        }

    def update(self, instance, validated_data):
        password = validated_data.pop('password', None)
        instance = super().update(instance, validated_data)
        if password:
            instance.set_password(password)
            instance.save(update_fields=['password'])
        return instance
