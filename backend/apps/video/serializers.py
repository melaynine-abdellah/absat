from rest_framework import serializers
from apps.users.serializers import UserSerializer
from apps.media_assets.serializers import MediaAssetSerializer
from .models import VideoJob


class VideoJobSerializer(serializers.ModelSerializer):
    created_by_detail = UserSerializer(source='created_by', read_only=True)
    input_assets_detail = MediaAssetSerializer(source='input_assets', many=True, read_only=True)

    class Meta:
        model = VideoJob
        fields = [
            'id', 'title', 'description', 'status',
            'input_assets', 'input_assets_detail',
            'output_file', 'settings_data',
            'created_by', 'created_by_detail',
            'created_at', 'updated_at', 'error_message',
        ]
        read_only_fields = ['id', 'output_file', 'status', 'created_by',
                            'created_at', 'updated_at', 'error_message']


class VideoJobCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = VideoJob
        fields = ['title', 'description', 'input_assets', 'settings_data']
        extra_kwargs = {
            'input_assets': {'required': False},
            'settings_data': {'required': False},
        }

    def create(self, validated_data):
        validated_data['created_by'] = self.context['request'].user
        return super().create(validated_data)


class VideoJobUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = VideoJob
        fields = ['title', 'description', 'status', 'input_assets', 'settings_data', 'error_message']
        extra_kwargs = {field: {'required': False} for field in fields}
