from rest_framework import serializers
from apps.users.serializers import UserSerializer
from .models import MediaAsset


class MediaAssetSerializer(serializers.ModelSerializer):
    uploaded_by_detail = UserSerializer(source='uploaded_by', read_only=True)
    file_size_mb = serializers.ReadOnlyField()
    expires_at = serializers.SerializerMethodField()

    class Meta:
        model = MediaAsset
        fields = [
            'id', 'title', 'description', 'asset_type', 'file',
            'file_size', 'file_size_mb', 'mime_type', 'duration',
            'status', 'uploaded_by', 'uploaded_by_detail',
            'created_at', 'updated_at', 'expires_at',
        ]

    def get_expires_at(self, obj):
        # Uploaded images/videos are retained for MEDIA_RETENTION_DAYS days.
        from django.utils import timezone
        from .retention import retention_days
        if obj.asset_type not in (MediaAsset.ASSET_IMAGE, MediaAsset.ASSET_VIDEO):
            return None
        if not obj.created_at:
            return None
        return obj.created_at + timezone.timedelta(days=retention_days())
        read_only_fields = ['id', 'asset_type', 'file_size', 'mime_type', 'uploaded_by', 'created_at', 'updated_at']


class MediaAssetCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = MediaAsset
        fields = ['title', 'description', 'file', 'duration']

    def create(self, validated_data):
        validated_data['uploaded_by'] = self.context['request'].user
        return super().create(validated_data)


class MediaAssetUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = MediaAsset
        fields = ['title', 'description', 'status', 'duration']
        extra_kwargs = {field: {'required': False} for field in fields}
