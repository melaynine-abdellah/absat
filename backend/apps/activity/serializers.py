from rest_framework import serializers
from apps.users.serializers import UserSerializer
from .models import ActivityLog


class ActivityLogSerializer(serializers.ModelSerializer):
    user_detail = UserSerializer(source='user', read_only=True)
    action_display = serializers.CharField(source='get_action_display', read_only=True)

    class Meta:
        model = ActivityLog
        fields = [
            'id', 'user', 'user_detail', 'action', 'action_display',
            'description', 'object_type', 'object_id',
            'ip_address', 'created_at',
        ]
        read_only_fields = fields
